import "reflect-metadata";
import "dotenv/config";
import { AppDataSource } from "../shared/config/database";
import { getFirebaseAuth } from "../shared/config/firebase";
import { seedPermissions } from "../shared/config/seedPermission";
import { UserRepository } from "../modules/User/infraestructure/adapters/User.repository";
import { RoleRepository } from "../modules/Role/infraestructure/adapters/Role.repository";
import { ChangeUserRoleUseCase } from "../modules/User/application/use-cases/ChangeUserRoleUseCase";
import { ROLE_IDS } from "../modules/Role/domain/entities/Role";

/**
 * Cambia el rol de un usuario desde la consola, en Firebase y en la base de datos, con la misma
 * lógica que PATCH /users/:userId/role. Sirve para emergencias o pruebas; lo normal es que el
 * superadmin asigne los roles desde su panel. El usuario debe haberse registrado antes
 * (POST /users).
 *
 * No asigna el rol 4 ni cambia al superadmin: existe uno solo y lo crea el backend al arrancar
 * con SUPERADMIN_EMAIL (shared/config/superadmin.ts, ADR-026).
 *
 * Uso:     npx ts-node --transpile-only src/scripts/setRol.ts <correo> <rolId>
 * Ejemplo: npx ts-node --transpile-only src/scripts/setRol.ts persona@uniempresarial.edu.co 2
 * Roles:   0 pendiente · 1 userEstandar · 2 vigilante · 3 administrador
 */
async function main() {
  const [email, roleArg] = process.argv.slice(2);
  const roleId = Number(roleArg);

  if (!email || !Number.isInteger(roleId)) {
    console.error("Uso: npx ts-node --transpile-only src/scripts/setRol.ts <correo> <rolId>");
    process.exit(1);
  }

  await AppDataSource.initialize();

  try {
    // Por si el servidor nunca ha arrancado con esta base: crea los roles y los permisos.
    await seedPermissions(AppDataSource);

    const user = await getFirebaseAuth().getUserByEmail(email);
    const changeRole = new ChangeUserRoleUseCase(new UserRepository(AppDataSource), new RoleRepository(AppDataSource));

    // La consola corre con las credenciales del servidor: equivale a un superadmin.
    await changeRole.execute({ userId: user.uid, roleId, requesterRoleId: ROLE_IDS.SUPERADMIN });
    console.log(`Rol ${roleId} asignado a ${email} en Firebase y en la base de datos.`);
    console.log("La persona debe volver a iniciar sesión para que su token traiga el rol nuevo.");
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
