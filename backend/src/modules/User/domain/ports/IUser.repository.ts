import { User } from "../entities/User";

export interface IUserRepository{
    addUser(user:User):Promise<User>;
    getUserById(id:string):Promise<User | null>;
    getUserByIdIncludingInactive(id:string):Promise<User | null>;
    /** Activos, del más reciente al más antiguo; con `roleId`, solo los de ese rol. */
    getAllUsers(roleId?: number):Promise<User[]>;
    /** Todos los de un rol, activos o no. */
    findByRole(roleId: number):Promise<User[]>;
    getAllUserUnactive():Promise<User[]>;
    restoreUser(id:string):Promise<boolean>;
    deleteUser(id:string):Promise<boolean>;
    /** Cambia solo el rol en la base de datos; el claim de Firebase lo cambia ChangeUserRoleUseCase. */
    updateRole(id:string, roleId:number):Promise<void>;
}
