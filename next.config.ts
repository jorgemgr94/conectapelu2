import createNextIntlPlugin from 'next-intl/plugin';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Images are validated and stored by server actions: 2 MB per file plus the form overhead.
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
