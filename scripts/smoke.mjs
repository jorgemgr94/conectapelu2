// Read-only check of a deployed site. Usage: pnpm smoke https://example.com
const base = process.argv[2]?.replace(/\/$/, '');
if (!base) {
  console.error('Usage: pnpm smoke <address>');
  process.exit(2);
}

const get = (path) =>
  fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(20_000) });

const checks = {
  'home, catalog and sign-in open': async () => {
    const pages = await Promise.all(['/', '/pets', '/login'].map(get));
    return pages.every((page) => page.status === 200);
  },
  'the first pet of the catalog opens': async () => {
    const id = (await (await get('/pets')).text()).match(/\/pets\/([0-9a-f-]{36})/)?.[1];
    // An empty catalog is valid.
    return !id || (await get(`/pets/${id}`)).status === 200;
  },
  'private areas send visitors to sign in': async () => {
    const pages = await Promise.all(['/admin/users', '/org/any/dashboard', '/user'].map(get));
    return pages.every(
      (page) => page.status === 307 && page.headers.get('location')?.includes('/login'),
    );
  },
  'a missing page answers 404': async () => (await get('/smoke-missing-page')).status === 404,
};

const results = await Promise.all(
  Object.entries(checks).map(async ([name, check]) => {
    const passed = await check().catch(() => false);
    console.log(`${passed ? 'PASS' : 'FAIL'} ${name}`);
    return passed;
  }),
);
process.exit(results.every(Boolean) ? 0 : 1);
