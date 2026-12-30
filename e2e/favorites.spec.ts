import { expect, test } from '@playwright/test';
import postgres from 'postgres';
import { signIn } from './session';

const organization = '/org/refugio-esperanza';

test.beforeEach(async () => {
  // The page cannot remove a favorite whose pet is not public, so an interrupted run would leave one.
  // playwright.config.ts already refuses a database that is not local.
  const sql = postgres(process.env.DATABASE_URL as string, { max: 1 });
  await sql`delete from favorites where user_id in (select id from users where email = 'person-2@example.test')`;
  await sql.end();
});

test('a saved pet that leaves the catalog is explained, and comes back on its own', async ({
  browser,
}) => {
  const name = `Favorita ${Date.now().toString(36)}`;
  const [reviewer, person] = await Promise.all(
    ['reviewer', 'person-2'].map((account) => signIn(browser, account)),
  );
  await person.goto('/user/favorites');
  await expect(person.getByRole('heading', { name: 'Aún no tienes favoritos' })).toBeVisible();

  await reviewer.goto(`${organization}/pets/new`);
  await reviewer.getByLabel('Nombre').fill(name);
  await reviewer.getByRole('button', { name: 'Agregar peludo' }).click();
  await reviewer.getByRole('button', { name: 'Pasar a revisión' }).click();
  await reviewer.getByRole('button', { name: 'Poner en adopción' }).click();
  await expect(reviewer.getByRole('button', { name: 'Reservar' })).toBeVisible();
  const petId = new URL(reviewer.url()).pathname.split('/').pop();

  await person.goto(`/pets/${petId}`);
  await person.getByRole('button', { name: 'Guardar en favoritos' }).click();
  await expect(person.getByRole('button', { name: 'Quitar de favoritos' })).toBeEnabled();
  await person.goto('/user/favorites');
  await expect(person.getByRole('link', { name })).toBeVisible();

  await reviewer.getByRole('button', { name: 'Pasar a revisión' }).click();
  await expect(reviewer.getByRole('button', { name: 'Poner en adopción' })).toBeVisible();
  await person.reload();
  await expect(
    person.getByRole('heading', { name: 'Ninguno de tus favoritos está disponible ahora' }),
  ).toBeVisible();
  // It must not say which pet it was or what happened to it.
  await expect(person.getByText(name)).toHaveCount(0);
  await expect(person.getByRole('link', { name: 'Explorar peludos' })).toHaveAttribute(
    'href',
    '/pets',
  );

  await reviewer.getByRole('button', { name: 'Poner en adopción' }).click();
  await expect(reviewer.getByRole('button', { name: 'Reservar' })).toBeVisible();
  await person.reload();
  await person.getByRole('button', { name: 'Quitar de favoritos' }).click();
  await expect(person.getByRole('heading', { name: 'Aún no tienes favoritos' })).toBeVisible();

  // Leave the shared local data as it was.
  const admin = await signIn(browser, 'org-admin');
  await admin.goto(`${organization}/pets/${petId}`);
  await admin.getByRole('button', { name: 'Archivar' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Archivar' }).click();
  await expect(admin.getByText('Este peludo está archivado')).toBeVisible();
});
