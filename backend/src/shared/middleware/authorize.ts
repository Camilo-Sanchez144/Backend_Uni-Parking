import { Request, Response, NextFunction } from "express";
import { verifyFirebaseToken } from "../auth/verifyFirebaseToken";
import { AppDataSource } from "../config/database";
import { RoleRepository } from "../../modules/Role/infraestructure/adapters/Role.repository";
import { ValidatePermissionUseCase } from "../../modules/Role/application/use-cases/ValidatePermissionUseCase";
import { ROLE_IDS } from "../../modules/Role/domain/entities/Role";

/**
 * Código que acompaña el 403 de una cuenta en revisión, para que el frontend lo distinga
 * de un «no autorizado» común y muestre la pantalla de espera (ADR-026).
 */
export const PENDING_APPROVAL_CODE = "PENDING_APPROVAL";

/**
 * Exige un token válido de Firebase (`Authorization: Bearer <token>`) cuyo rol (claim `rolId`)
 * tenga el permiso `action` en la tabla RolePermission. Los permisos están en seedPermission.ts.
 *
 * Responde 401 sin token o con uno vencido; 403 con `code: PENDING_APPROVAL` si la cuenta
 * está en revisión; 403 si el usuario no tiene rol o su rol no tiene el permiso, y 500 si
 * falla la consulta. Si pasa, deja el token decodificado en `req.user`.
 */
export function authorize(validatePermission: ValidatePermissionUseCase, action: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    let decoded;

    try {
      decoded = await verifyFirebaseToken(req.headers.authorization);
    } catch {
      res.status(401).json({ error: "Token inválido o expirado" });
      return;
    }

    const roleId = decoded.rolId;
    if (typeof roleId !== "number") {
      res.status(403).json({ error: "Usuario sin rol asignado" });
      return;
    }

    // El rol 0 no tiene permisos: se responde antes de consultar la base de datos.
    if (roleId === ROLE_IDS.PENDIENTE) {
      res.status(403).json({ error: "Tu cuenta está en revisión", code: PENDING_APPROVAL_CODE });
      return;
    }

    try {
      const hasPermission = await validatePermission.execute(roleId, action);
      if (!hasPermission) {
        res.status(403).json({ error: "No autorizado" });
        return;
      }
    } catch {
      res.status(500).json({ error: "Error al validar permisos" });
      return;
    }

    (req as any).user = decoded;
    next();
  };
}
const roleRepository = new RoleRepository(AppDataSource);
export const validatePermission = new ValidatePermissionUseCase(roleRepository);