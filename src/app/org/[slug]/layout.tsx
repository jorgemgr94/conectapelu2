import { OrgShell } from '@/components/org';
import { requireOrganizationPage } from '@/server/organization-access';

interface OrgLayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function OrgLayout({ children, params }: OrgLayoutProps) {
  const { slug } = await params;
  const { actor, organization } = await requireOrganizationPage(slug);

  return (
    <OrgShell user={actor} organizationSlug={slug} organizationName={organization.name}>
      {children}
    </OrgShell>
  );
}
