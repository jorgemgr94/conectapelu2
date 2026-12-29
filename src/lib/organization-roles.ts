/** Organization roles from least to most access. Each role includes the ones before it. */
export const organizationRoles = ['member', 'reviewer', 'org_admin'] as const;

export type OrganizationRole = (typeof organizationRoles)[number];

export function hasRole(role: OrganizationRole, minimum: OrganizationRole): boolean {
  return organizationRoles.indexOf(role) >= organizationRoles.indexOf(minimum);
}
