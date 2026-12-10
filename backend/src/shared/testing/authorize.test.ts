import { describe, it, expect, vi, beforeEach } from "vitest";

const { verifyMock } = vi.hoisted(() => ({ verifyMock: vi.fn() }));

vi.mock("../auth/verifyFirebaseToken", () => ({ verifyFirebaseToken: verifyMock }));
vi.mock("../config/database", () => ({ AppDataSource: {} }));

import { authorize } from "../middleware/authorize";

const validatePermission = { execute: vi.fn() } as any;

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

async function run() {
  const req: any = { headers: { authorization: "Bearer x" } };
  const res = mockRes();
  const next = vi.fn();
  await authorize(validatePermission, "user:change-role")(req, res, next);
  return { req, res, next };
}

describe("authorize", () => {
  beforeEach(() => {
    verifyMock.mockReset();
    validatePermission.execute.mockReset();
  });

  // TC01 / TC02
  it("401 si el token es inválido o expiró", async () => {
    verifyMock.mockRejectedValue(new Error("bad"));
    const { res, next } = await run();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "Token inválido o expirado" });
    expect(next).not.toHaveBeenCalled();
  });

  // TC03
  it("403 si el token no trae rolId numérico", async () => {
    verifyMock.mockResolvedValue({ uid: "u1" });
    const { res, next } = await run();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "Usuario sin rol asignado" });
    expect(next).not.toHaveBeenCalled();
  });

  it("403 si el rolId llega como texto y no como número", async () => {
    verifyMock.mockResolvedValue({ uid: "u1", rolId: "4" });
    const { res } = await run();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  // TC04 / TC05
  it("403 si el rol no tiene el permiso", async () => {
    verifyMock.mockResolvedValue({ uid: "u1", rolId: 1 });
    validatePermission.execute.mockResolvedValue(false);
    const { res, next } = await run();
    expect(validatePermission.execute).toHaveBeenCalledWith(1, "user:change-role");
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "No autorizado" });
    expect(next).not.toHaveBeenCalled();
  });

  it("500 si falla la validación de permisos", async () => {
    verifyMock.mockResolvedValue({ uid: "u1", rolId: 1 });
    validatePermission.execute.mockRejectedValue(new Error("db"));
    const { res, next } = await run();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(next).not.toHaveBeenCalled();
  });

  // TC06
  it("deja pasar y llena req.user si tiene permiso", async () => {
    const decoded = { uid: "u1", rolId: 4 };
    verifyMock.mockResolvedValue(decoded);
    validatePermission.execute.mockResolvedValue(true);
    const { req, next } = await run();
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual(decoded);
  });
});