export const organizationSorts = ['newest', 'oldest', 'name'] as const;
export type OrganizationSort = (typeof organizationSorts)[number];
