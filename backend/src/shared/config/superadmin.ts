import { DataSource } from "typeorm";
import type { UserRecord } from "firebase-admin/auth";
import { getFirebaseAuth } from "./firebase";
import { ROLE_IDS } from "../../modules/Role/domain/entities/Role";
import { User } from "../../modules/User/domain/entities/User";
import { UserRepository } from "../../modules/User/infraestructure/adapters/User.repository";

/**
 * Creación del único superadmin (ADR-026).
 *
 * La contraseña **no se guarda en la base de datos**: la guarda y la cifra Firebase, como la
 * de cualquier cuenta de correo y contraseña. La base solo guarda la fila del usuario con el
 * rol 4, y Firebase el claim `rolId: 4` que lee `authorize`.
 *
 * Variables del `.env`:
 * - `SUPERADMIN_EMAIL`: correo `@uniempresarial.edu.co` de un buzón que alguien lea (ahí
 *   llega el enlace para recuperar la contraseña).
 * - `SUPERADMIN_PASSWORD`: solo hace falta para crear la cuenta; después se puede borrar.
 * - `SUPERADMIN_NAME` (opcional): nombre que se muestra; por defecto «Superadministrador».
 */

/** Mismo dominio que exige `POST /users` (PEN-029: debería venir del `.env`). */
const INSTITUTIONAL_EMAIL = /^[^@\s]+@uniempresarial\.edu\.co$/i;

/** Mismas reglas de nombre que `RegisterUser.validation.ts`. */
const VALID_NAME = /^[A-Za-zÁÉÍÓÚáéíóúñÑ\s]{2,100}$/;

/** Más que el mínimo de Firebase (6): es la cuenta con más poder de la aplicación. */
export const SUPERADMIN_PASSWORD_MIN_LENGTH = 12;

/** Qué hizo {@link ensureSuperadmin}, para escribirlo en la consola al arrancar. */
export type SuperadminResult = {
  status: "created" | "exists" | "not-configured";
  message: string;
};

/**
 * Error de configuración del superadmin: el mensaje dice qué variable revisar.
 */
export class SuperadminConfigError extends Error {}

/**
 * Comprueba que la contraseña cumpla el mínimo.
 *
 * @throws SuperadminConfigError si es más corta que {@link SUPERADMIN_PASSWORD_MIN_LENGTH}.
 */
export function assertSuperadminPassword(password: string): void {
  if (password.length < SUPERADMIN_PASSWORD_MIN_LENGTH) {
    throw new SuperadminConfigError(
      `SUPERADMIN_PASSWORD debe tener al menos ${SUPERADMIN_PASSWORD_MIN_LENGTH} caracteres`,
    );
  }
}

/** Busca la cuenta de Firebase por correo; null si no existe. */
async function findFirebaseUser(email: string): Promise<UserRecord | null> {
  try {
    return await getFirebaseAuth().getUserByEmail(email);
  } catch (error) {
    if ((error as { code?: string }).code === "auth/user-not-found") {
      return null;
    }
    throw error;
  }
}

/**
 * Crea el superadmin si todavía no existe ninguno. Se llama en cada arranque y es seguro
 * repetirlo:
 *
 * - Si ya hay un superadmin en la base de datos, no hace nada.
 * - Si no hay `SUPERADMIN_EMAIL`, no hace nada y lo avisa: sin superadmin nadie nuevo obtiene
 *   acceso.
 * - Si la cuenta de Firebase no existe, la crea con `SUPERADMIN_PASSWORD`.
 * - Si ya existe, **nunca le cambia la contraseña**; solo le pone una si no tenía (p. ej.
 *   porque antes entró con Microsoft).
 * - Luego crea o actualiza su fila con el rol 4 y le pone el claim `rolId: 4`.
 *
 * @param dataSource Conexión ya inicializada.
 * @returns Qué hizo, con un mensaje para la consola.
 * @throws SuperadminConfigError si el correo, el nombre o la contraseña no sirven.
 */
export async function ensureSuperadmin(dataSource: DataSource): Promise<SuperadminResult> {
  const users = new UserRepository(dataSource);
  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase() ?? "";

  const existing = await users.findByRole(ROLE_IDS.SUPERADMIN);
  if (existing.length > 0) {
    const current = existing[0]!;
    const note = email && current.email.toLowerCase() !== email
      ? ` SUPERADMIN_EMAIL (${email}) no se usa: solo puede haber uno.`
      : "";
    const many = existing.length > 1 ? ` Atención: hay ${existing.length} usuarios con el rol 4.` : "";
    return { status: "exists", message: `Superadmin: ya existe (${current.email}).${note}${many}` };
  }

  if (!email) {
    return {
      status: "not-configured",
      message: "Superadmin: no hay ninguno y falta SUPERADMIN_EMAIL en el .env. Sin él nadie puede aprobar cuentas nuevas.",
    };
  }

  if (!INSTITUTIONAL_EMAIL.test(email)) {
    throw new SuperadminConfigError("SUPERADMIN_EMAIL debe ser un correo @uniempresarial.edu.co");
  }

  const name = (process.env.SUPERADMIN_NAME ?? "Superadministrador").trim();
  if (!VALID_NAME.test(name)) {
    throw new SuperadminConfigError("SUPERADMIN_NAME solo puede tener letras y espacios (2 a 100)");
  }

  const password = process.env.SUPERADMIN_PASSWORD ?? "";
  const auth = getFirebaseAuth();
  let firebaseUser = await findFirebaseUser(email);

  if (!firebaseUser) {
    assertSuperadminPassword(password);
    firebaseUser = await auth.createUser({ email, password, displayName: name, emailVerified: true });
  } else if (!firebaseUser.providerData.some((provider) => provider.providerId === "password")) {
    // Existe (p. ej. entró con Microsoft), pero sin contraseña: se le agrega una.
    assertSuperadminPassword(password);
    firebaseUser = await auth.updateUser(firebaseUser.uid, { password });
  }

  const row = await users.getUserByIdIncludingInactive(firebaseUser.uid);
  if (!row) {
    await users.addUser(new User(firebaseUser.uid, name, email, ROLE_IDS.SUPERADMIN, []));
  } else {
    await users.updateRole(firebaseUser.uid, ROLE_IDS.SUPERADMIN);
  }

  await auth.setCustomUserClaims(firebaseUser.uid, {
    ...(firebaseUser.customClaims ?? {}),
    rolId: ROLE_IDS.SUPERADMIN,
  });

  const inactive = row && !row.status_user ? " Su usuario está dado de baja en la base de datos: reactívalo." : "";
  return {
    status: "created",
    message: `Superadmin: listo (${email}). Ya puedes borrar SUPERADMIN_PASSWORD del .env.${inactive}`,
  };
}
