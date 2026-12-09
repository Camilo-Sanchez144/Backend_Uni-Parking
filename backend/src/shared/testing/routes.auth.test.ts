import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

const { verifyMock } = vi.hoisted(() => ({ verifyMock: vi.fn() }));

vi.mock("../auth/verifyFirebaseToken", () => ({ verifyFirebaseToken: verifyMock }));
vi.mock("../config/database", () => ({ AppDataSource: { query: vi.fn(), getRepository: vi.fn() } }));
vi.mock("../../scripts/testRestoreUser", () => ({ RestoreUserFirebase: vi.fn() }));
vi.mock("../../modules/Role/infraestructure/persistence/Permission.Entity", () => ({ PermissionEntity: class {} }));
vi.mock("../../modules/Role/infraestructure/persistence/RolePermission.Entity", () => ({ RolePermissionEntity: class {} }));
vi.mock("../../modules/Role/infraestructure/persistence/Role.entity", () => ({ RoleEntity: class {} }));
vi.mock("../../modules/User/infraestructure/persistence/User.Entity", () => ({ UserEntity: class {} }));

import { createApp } from "../../bootstrap/app";
import { PERMISSIONS } from "../config/seedPermission";

const app = createApp();

type Method = "get" | "post" | "put" | "patch" | "delete";

// Cada permiso del seed trae su ruta: "<MÉTODO> <ruta>"
const protectedRoutes = PERMISSIONS.map((p) => {
  const [method, path] = p.route_permission.split(" ");
  return { method: method?.toLowerCase() as Method, url: path?.replace(/:\w+/g, "1") };
});

describe("rutas protegidas", () => {
  beforeEach(() => {
    verifyMock.mockReset();
    verifyMock.mockRejectedValue(new Error("sin token"));
  });

  // TC01: las 32 rutas del seed
  it.each(protectedRoutes)("$method $url responde 401 sin token", async ({ method, url }) => {
    const res = await request(app)[method](url!);
    expect(res.status).toBe(401);
  });

  it("POST /users también exige un token válido", async () => {
    const res = await request(app).post("/users").send({ name: "Camilo", email: "camilo@test.com" });
    expect(res.status).toBe(401);
  });

  // TC02
  it("token inválido: 401 con el mensaje esperado", async () => {
    const res = await request(app).get("/vehicles").set("Authorization", "Bearer malo");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Token inválido o expirado" });
  });

  // TC03
  it("token válido sin rol: 403", async () => {
    verifyMock.mockResolvedValue({ uid: "u1" });
    const res = await request(app).get("/vehicles").set("Authorization", "Bearer ok");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "Usuario sin rol asignado" });
  });
});