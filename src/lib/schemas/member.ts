import { z } from 'zod';
import { organizationRoles } from '../organization-roles';

export const memberRoleSchema = z.enum(organizationRoles);

export const addMemberSchema = z.strictObject({
  email: z.email().trim().toLowerCase().max(255),
  role: memberRoleSchema,
});
