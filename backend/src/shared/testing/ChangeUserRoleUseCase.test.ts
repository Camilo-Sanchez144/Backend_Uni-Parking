import { describe, it, expect, vi, beforeEach } from "vitest";

const { authMock } = vi.hoisted(() => ({
  authMock: { getUser: vi.fn(), setCustomUserClaims: vi.fn() },
}));
vi.mock("../config/firebase", () => ({ getFirebaseAuth: () => authMock }));

import { ChangeUserRoleUseCase, ChangeUserRoleError } from "../../modules/User/application/use-cases/ChangeUserRoleUseCase";
import { ROLE_IDS } from "../../modules/Role/domain/entities/Role";
import { User } from "../../modules/User/domain/entities/User";

const userWithRole = (roleId: number) => new User("uid-1", "Camilo", "camilo@test.com", roleId, [], true);

function setup(currentRoleId: number) {
  const users = {
    getUserById: vi.fn().mockResolvedValue(userWithRole(currentRoleId)),
    updateRole: vi.fn().mockResolvedValue(undefined),
  };
  const roles = { getRoleWithPermissions: vi.fn().mockResolvedValue({ id: 1 }) };
  return { users, roles, useCase: new ChangeUserRoleUseCase(users as any, roles as any) };
}

describe("ChangeUserRoleUseCase", () => {
  beforeEach(() => {
    authMock.getUser.mockReset();
    authMock.getUser.mockResolvedValue({ customClaims: {} });
    authMock.setCustomUserClaims.mockReset();
    authMock.setCustomUserClaims.mockResolvedValue(undefined);
  });

  // TC07
  it("el administrador asigna vigilante: actualiza la BD y el claim de Firebase", async () => {
    const { users, useCase } = setup(ROLE_IDS.USER_ESTANDAR);
    const result = await useCase.execute({ userId: "uid-1", roleId: ROLE_IDS.VIGILANTE, requesterRoleId: ROLE_IDS.ADMINISTRADOR });

    expect(users.updateRole).toHaveBeenCalledWith("uid-1", ROLE_IDS.VIGILANTE);
    expect(authMock.setCustomUserClaims).toHaveBeenCalledWith("uid-1", expect.objectContaining({ rolId: ROLE_IDS.VIGILANTE }));
    expect(result.roleId).toBe(ROLE_IDS.VIGILANTE);
  });

  // TC08
  it.each([ROLE_IDS.ADMINISTRADOR, ROLE_IDS.SUPERADMIN])("el administrador NO puede asignar el rol %s", async (roleId) => {
    const { users, useCase } = setup(ROLE_IDS.VIGILANTE);
    await expect(
      useCase.execute({ userId: "uid-1", roleId, requesterRoleId: ROLE_IDS.ADMINISTRADOR }),
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(users.updateRole).not.toHaveBeenCalled();
    expect(authMock.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("el administrador NO puede cambiar el rol de otro administrador", async () => {
    const { users, useCase } = setup(ROLE_IDS.ADMINISTRADOR);
    await expect(
      useCase.execute({ userId: "uid-1", roleId: ROLE_IDS.VIGILANTE, requesterRoleId: ROLE_IDS.ADMINISTRADOR }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(users.updateRole).not.toHaveBeenCalled();
  });

  // TC09
  it("el superadmin puede asignar administrador", async () => {
    const { users, useCase } = setup(ROLE_IDS.VIGILANTE);
    const result = await useCase.execute({ userId: "uid-1", roleId: ROLE_IDS.ADMINISTRADOR, requesterRoleId: ROLE_IDS.SUPERADMIN });

    expect(users.updateRole).toHaveBeenCalledWith("uid-1", ROLE_IDS.ADMINISTRADOR);
    expect(result.roleId).toBe(ROLE_IDS.ADMINISTRADOR);
  });

  it("404 si el usuario no existe o está dado de baja", async () => {
    const { users, useCase } = setup(ROLE_IDS.USER_ESTANDAR);
    users.getUserById.mockResolvedValue(null);
    await expect(
      useCase.execute({ userId: "x", roleId: ROLE_IDS.VIGILANTE, requesterRoleId: ROLE_IDS.SUPERADMIN }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("400 si el rol no existe", async () => {
    const { roles, useCase } = setup(ROLE_IDS.USER_ESTANDAR);
    roles.getRoleWithPermissions.mockResolvedValue(null);
    await expect(
      useCase.execute({ userId: "uid-1", roleId: 99, requesterRoleId: ROLE_IDS.SUPERADMIN }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("si Firebase falla, la BD vuelve al rol anterior y el error se relanza", async () => {
    const { users, useCase } = setup(ROLE_IDS.USER_ESTANDAR);
    authMock.setCustomUserClaims.mockRejectedValue(new Error("firebase caído"));

    await expect(
      useCase.execute({ userId: "uid-1", roleId: ROLE_IDS.VIGILANTE, requesterRoleId: ROLE_IDS.ADMINISTRADOR }),
    ).rejects.toThrow("firebase caído");

    expect(users.updateRole).toHaveBeenNthCalledWith(1, "uid-1", ROLE_IDS.VIGILANTE);
    expect(users.updateRole).toHaveBeenNthCalledWith(2, "uid-1", ROLE_IDS.USER_ESTANDAR);
  });
});