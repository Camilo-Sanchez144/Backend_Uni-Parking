import { Column, CreateDateColumn, Entity, OneToMany, PrimaryColumn } from "typeorm";
import { VehicleEntity } from "../../../Vehicle/infraestructure/persistence/Vehicles.Entity";
import { IncidentEntity } from "../../../Incidents/infraestructure/persistence/Incidents.Entity";

@Entity('User')
export class UserEntity{
    @PrimaryColumn({type:'varchar'})
    id_user!: string;

    @Column({type:'varchar'})
    name_user!: string;

    @Column({type:'varchar', unique: true })
    email_user!: string;

    @Column({type:'varchar'})
    role_id_user!:string;

    @OneToMany(() => VehicleEntity, (vehicle) => vehicle.owner)
    vehicles!: VehicleEntity[];

    @OneToMany(()=> IncidentEntity, (incident) => incident.owner)
    incidents!:IncidentEntity[];

    @Column({type:'boolean'})
    status_user!:boolean;

    /**
     * Fecha y hora del registro; la pone PostgreSQL al insertar. Las filas que ya existían
     * reciben la fecha en que se agregó la columna. En producción hay que crearla con una
     * migración (PEN-035).
     */
    @CreateDateColumn({ type: 'timestamptz' })
    created_at_user!: Date;
}