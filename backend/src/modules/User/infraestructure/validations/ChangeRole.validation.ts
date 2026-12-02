import * as joi from 'joi';

export type ChangeRoleData = {
  roleId: number;
};

type ValidationResult = {
  error: joi.ValidationError | undefined;
  value: ChangeRoleData;
};

/**
 * Cuerpo de PATCH /users/:userId/role. Acepta 0 (devolver la cuenta a revisión, ADR-026).
 * Que el rol exista y se pueda asignar lo revisa ChangeUserRoleUseCase.
 */
export function validateChangeRole(data: any): ValidationResult {
  const schema = joi.object({
    roleId: joi.number()
      .integer()
      .min(0)
      .required()
      .messages({
        'number.base': 'El rol debe ser un número',
        'number.integer': 'El rol debe ser un número entero',
        'number.min': 'El rol no puede ser negativo',
        'any.required': 'El rol es obligatorio',
      }),
  });

  return schema.validate(data);
}
