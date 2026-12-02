import { createApp } from "../bootstrap/app";
import { AppDataSource } from "../shared/config/database";
import { seedPermissions } from "../shared/config/seedPermission";
import { ensureSuperadmin } from "../shared/config/superadmin";

async function main() {
  try {
    await AppDataSource.initialize();
    console.log("Conectado a la BD");
  } catch (err) {
    console.error("Error conectando a la BD:", err);
    process.exit(1);
  }

  try {
    const seed = await seedPermissions(AppDataSource);
    console.log(
      `Roles y permisos sincronizados: ${seed.roles} roles, ${seed.permissions} permisos, ${seed.assignments} asignaciones`,
    );
  } catch (err) {
    console.error("Error ejecutando el seed de permisos:", err);
    process.exit(1);
  }

  // Después del seed, porque necesita el rol 4. Si falla, el servidor arranca igual: el resto
  // de la aplicación funciona, y el mensaje dice qué variable del .env revisar (ADR-026).
  try {
    const superadmin = await ensureSuperadmin(AppDataSource);
    const log = superadmin.status === "not-configured" ? console.warn : console.log;
    log(superadmin.message);
  } catch (err) {
    console.error("Superadmin: no se pudo crear.", err instanceof Error ? err.message : err);
  }

  const app = createApp();
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Servidor corriendo en http://localhost:${PORT}`));
}

main();