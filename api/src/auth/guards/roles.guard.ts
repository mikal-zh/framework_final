import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * Global guard executed after `JwtAuthGuard`.
 * When a route declares `@Roles(...)`, only users with one of those roles may call it (403 otherwise).
 * Routes without `@Roles` are open to every authenticated user.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  /**
   * Compares the role of the current user with the roles required by the route.
   *
   * @param context - Current request context.
   * @returns `true` when access is allowed; Nest turns `false` into a 403 response.
   */
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredRoles === undefined || requiredRoles.length === 0) {
      return true;
    }
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    return (
      request.user !== undefined && requiredRoles.includes(request.user.role)
    );
  }
}
