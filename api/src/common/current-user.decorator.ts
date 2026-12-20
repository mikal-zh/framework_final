import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

export interface AuthUser {
  id: string;
  email: string;
}

export type AuthRequest = Request & { user: AuthUser };

/** Returns the user that AuthGuard attached to the request. */
export const CurrentUser = createParamDecorator(
  (data: unknown, context: ExecutionContext): AuthUser => {
    return context.switchToHttp().getRequest<AuthRequest>().user;
  },
);
