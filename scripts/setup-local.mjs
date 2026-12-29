// Starts local Supabase, writes `.env` when it is missing, then migrates and seeds.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const SUPABASE = ['dlx', 'supabase@3.8.0'];
const UNUSED = 'studio,logflare,vector,imgproxy,edge-runtime,postgres-meta,supavisor';
const run = (args, options = {}) =>
  execFileSync('corepack', ['pnpm', ...args], { stdio: 'inherit', ...options });

run([...SUPABASE, 'start', '-x', UNUSED]);

const status = run([...SUPABASE, 'status', '-o', 'env'], {
  stdio: ['ignore', 'pipe', 'ignore'],
  encoding: 'utf8',
});
const values = Object.fromEntries(
  [...status.matchAll(/^(\w+)="?(.*?)"?$/gm)].map(([, key, value]) => [key, value]),
);
const env = {
  DATABASE_URL: values.DB_URL,
  NEXT_PUBLIC_SUPABASE_URL: values.API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: values.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: values.SERVICE_ROLE_KEY,
};
for (const [name, value] of Object.entries(env)) {
  if (!value) throw new Error(`Supabase did not report ${name}`);
}

if (!existsSync('.env')) {
  const content = Object.entries(env).map(([name, value]) => `${name}=${value}\n`);
  writeFileSync('.env', content.join(''), { mode: 0o600 });
  console.log('Created .env for local Supabase');
} else if (!readFileSync('.env', 'utf8').includes(env.DATABASE_URL)) {
  // Never migrate or seed whatever another configuration points to.
  throw new Error('.env already exists and does not use local Supabase. Move it and run again.');
}

run(['db:migrate']);
run(['db:seed']);
console.log('\nReady: pnpm dev');
