import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route (or a whole controller) to the given roles.
 * Checked by the global `RolesGuard`, which answers 403 for any other role.
 *
 * @param roles - Roles allowed to call the route.
 */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
