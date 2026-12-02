import { IUserRepository } from "../../domain/ports/IUser.repository";
import { User } from "../../domain/entities/User";
import { ROLE_IDS } from "../../../Role/domain/entities/Role";

/**
 * Rol con el que empieza todo usuario nuevo: «pendiente», sin permisos, hasta que el
 * superadmin le asigne el suyo (ADR-026). Antes era userEstandar, y quien no era
 * estudiante tenía que cambiarse a mano en la base de datos.
 */
export const NEW_USER_ROLE_ID = ROLE_IDS.PENDIENTE;

/** Datos con los que se crea el perfil: los toma `POST /users` del token y del cuerpo. */
export type CreateUserProfileData = {
  /** uid de Firebase; es también el id_user de la base de datos. */
  id: string;
  name: string;
  email: string;
};

/** Crea el perfil de quien inicia sesión por primera vez, en revisión. */
export class AddUserUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  /**
   * @param data Perfil de la persona.
   * @returns El usuario guardado, con el rol {@link NEW_USER_ROLE_ID}.
   */
  async execute(data: CreateUserProfileData): Promise<User> {
    const user = new User(data.id, data.name, data.email, NEW_USER_ROLE_ID, []);
    return this.userRepository.addUser(user);
  }
}
