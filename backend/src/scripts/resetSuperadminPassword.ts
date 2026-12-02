import "reflect-metadata";
import "dotenv/config";
import { AppDataSource } from "../shared/config/database";
import { getFirebaseAuth } from "../shared/config/firebase";
import { assertSuperadminPassword } from "../shared/config/superadmin";
import { ROLE_IDS } from "../modules/Role/domain/entities/Role";
import { UserRepository } from "../modules/User/infraestructure/adapters/User.repository";

/**
 * Restablece la contraseña del superadmin desde la consola, para cuando no hay acceso al
 * correo de recuperación (ADR-026). También cierra todas sus sesiones abiertas.
 *
 * Uso:
 *   1. Poner la contraseña nueva en SUPERADMIN_PASSWORD del .env (no en la línea de comandos:
 *      quedaría en el historial de la terminal).
 *   2. npm run superadmin:password
 *   3. Borrar SUPERADMIN_PASSWORD del .env.
 *
 * Busca al superadmin por su rol en la base de datos, no por SUPERADMIN_EMAIL.
 */
async function main() {
  const password = process.env.SUPERADMIN_PASSWORD ?? "";
  assertSuperadminPassword(password);

  await AppDataSource.initialize();

  try {
    const [superadmin] = await new UserRepository(AppDataSource).findByRole(ROLE_IDS.SUPERADMIN);
    if (!superadmin) {
      throw new Error("No hay superadmin en la base de datos: arranca el backend con SUPERADMIN_EMAIL para crearlo");
    }

    const auth = getFirebaseAuth();
    await auth.updateUser(superadmin.id, { password });
    // Los tokens que ya se entregaron dejan de renovarse: toca volver a iniciar sesión.
    await auth.revokeRefreshTokens(superadmin.id);

    console.log(`Contraseña de ${superadmin.email} cambiada y sesiones cerradas.`);
    console.log("Ahora borra SUPERADMIN_PASSWORD del .env.");
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
