import { describe, it, expect, vi } from "vitest";

// Entidades simuladas: aquí solo se prueban las listas del seed, no la base de datos
vi.mock("../../modules/Role/infraestructure/persistence/Permission.Entity", () => ({ PermissionEntity: class {} }));
vi.mock("../../modules/Role/infraestructure/persistence/RolePermission.Entity", () => ({ RolePermissionEntity: class {} }));
vi.mock("../../modules/Role/infraestructure/persistence/Role.entity", () => ({ RoleEntity: class {} }));
vi.mock("../../modules/User/infraestructure/persistence/User.Entity", () => ({ UserEntity: class {} }));

import { PERMISSIONS, ROLES, ROLE_PERMISSIONS } from "../config/seedPermission";
import { ROLE_IDS } from "../../modules/Role/domain/entities/Role";

const can = (roleId: number, permission: string) => ROLE_PERMISSIONS[roleId]?.includes(permission) ?? false;

describe("seed: consistencia de las listas", () => {
  it("no repite nombres de permisos", () => {
    const names = PERMISSIONS.map((p) => p.name_permission);
    expect(new Set(names).size).toBe(names.length);
  });

  it("no repite rutas de permisos", () => {
    const routes = PERMISSIONS.map((p) => p.route_permission);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("no repite ids ni nombres de roles", () => {
    expect(new Set(ROLES.map((r) => r.id_role)).size).toBe(ROLES.length);
    expect(new Set(ROLES.map((r) => r.name_role)).size).toBe(ROLES.length);
  });

  it("todo permiso asignado a un rol existe en PERMISSIONS", () => {
    const known = new Set(PERMISSIONS.map((p) => p.name_permission));
    for (const [roleId, perms] of Object.entries(ROLE_PERMISSIONS)) {
      const unknown = perms.filter((name) => !known.has(name));
      expect(unknown, `rol ${roleId}`).toEqual([]);
    }
  });

  it("cada rol de ROLES tiene su lista de permisos", () => {
    for (const role of ROLES) expect(ROLE_PERMISSIONS[role.id_role]).toBeDefined();
  });
});

describe("seed: matriz de roles", () => {
  // TC04
  it.each(["vehicle:read", "user:read", "incident:read", "visitor:read", "user:change-role"])(
    "userEstandar NO tiene %s",
    (permission) => expect(can(ROLE_IDS.USER_ESTANDAR, permission)).toBe(false),
  );

  // TC05
  it.each(["vehicle:authorize", "vehicle:deauthorize", "vehicle:update", "user:change-role", "parking-zone:create"])(
    "vigilante NO tiene %s",
    (permission) => expect(can(ROLE_IDS.VIGILANTE, permission)).toBe(false),
  );

  it.each(["access-record:entry", "access-record:exit", "access-record:visitor-entry", "access-record:visitor-exit"])(
    "vigilante SÍ tiene %s",
    (permission) => expect(can(ROLE_IDS.VIGILANTE, permission)).toBe(true),
  );

  // TC20
  it.each(["parking-zone:create", "parking-zone:update"])("solo administrador y superadmin tienen %s", (permission) => {
    expect(can(ROLE_IDS.ADMINISTRADOR, permission)).toBe(true);
    expect(can(ROLE_IDS.SUPERADMIN, permission)).toBe(true);
    expect(can(ROLE_IDS.VIGILANTE, permission)).toBe(false);
    expect(can(ROLE_IDS.USER_ESTANDAR, permission)).toBe(false);
  });

  // Desde el panel de superadmin, solo el superadmin cambia roles (SUPERADMIN_ONLY en el seed).
  it("el superadmin tiene todos los permisos, incluido user:change-role", () => {
    const all = PERMISSIONS.map((p) => p.name_permission);
    expect([...(ROLE_PERMISSIONS[ROLE_IDS.SUPERADMIN] ?? [])].sort()).toEqual([...all].sort());
  });

  it("el administrador tiene todos los permisos excepto user:change-role", () => {
    const all = PERMISSIONS.map((p) => p.name_permission).filter((name) => name !== "user:change-role");
    expect([...(ROLE_PERMISSIONS[ROLE_IDS.ADMINISTRADOR] ?? [])].sort()).toEqual([...all].sort());
    expect(can(ROLE_IDS.ADMINISTRADOR, "user:change-role")).toBe(false);
  });
});