import { Role } from '@prisma/client';

/**
 * Minimal user information attached to `request.user` once the JWT has been verified.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
}
