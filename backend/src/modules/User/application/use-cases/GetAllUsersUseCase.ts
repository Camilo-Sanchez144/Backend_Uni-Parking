import { IUserRepository } from "../../domain/ports/IUser.repository";
import { User } from "../../domain/entities/User";

/** Lista los usuarios activos; el panel del superadmin la filtra por rol (ADR-026). */
export class GetAllUsersUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  /**
   * @param roleId Si viene, solo los usuarios de ese rol (0 = pendientes).
   * @returns Del registro más reciente al más antiguo.
   */
  async execute(roleId?: number): Promise<User[]> {
    return this.userRepository.getAllUsers(roleId);
  }
}
