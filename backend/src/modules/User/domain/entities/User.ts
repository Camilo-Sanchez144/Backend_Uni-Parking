import { Vehicle } from './../../../Vehicle/domain/entities/Vehicle';

/** Usuario de la aplicación: perfil, rol y vehículos. */
export class User{
    constructor(
        /** uid de Firebase. */
        public readonly id: string,
        public readonly name: string,
        public readonly email: string,
        /** Rol según ROLE_IDS: 0 pendiente, 1 userEstandar, 2 vigilante, 3 administrador, 4 superadmin. */
        public readonly roleId: number,
        public readonly vehicles: Vehicle[],
        /** false si está dado de baja. */
        public status_user = true,
        /** Cuándo se registró; null mientras no se ha guardado. Lo usa el panel del superadmin (ADR-026). */
        public readonly createdAt: Date | null = null
    ) {}
}
