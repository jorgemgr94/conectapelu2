import { expect, test } from '@playwright/test';
import postgres from 'postgres';
import { signIn } from './session';

const organization = '/org/refugio-esperanza';

test.beforeEach(async () => {
  // An interrupted run would leave a favorite, and this test starts from an empty list.
  // playwright.config.ts already refuses a database that is not local.
  const sql = postgres(process.env.DATABASE_URL as string, { max: 1 });
  await sql`delete from favorites where user_id in (select id from users where email = 'person-2@example.test')`;
  await sql.end();
});

test('a saved pet stays in favorites and shows how its adoption is going', async ({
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
  const card = person.getByRole('listitem').filter({ hasText: name });
  await expect(card.getByText('En adopción', { exact: true })).toBeVisible();
  await expect(card.getByRole('link', { name })).toHaveAttribute('href', `/pets/${petId}`);

  await reviewer.getByRole('button', { name: 'Reservar' }).click();
  await expect(reviewer.getByRole('button', { name: 'Poner en adopción' })).toBeVisible();
  await person.reload();
  await expect(card.getByText('En proceso de adopción')).toBeVisible();
  // Its public page does not open now.
  await expect(card.getByRole('link')).toHaveCount(0);

  await reviewer.getByRole('button', { name: 'Poner en adopción' }).click();
  await expect(reviewer.getByRole('button', { name: 'Reservar' })).toBeVisible();
  await person.reload();
  await expect(card.getByRole('link', { name })).toBeVisible();

  await reviewer.getByRole('button', { name: 'Pasar a revisión' }).click();
  await expect(reviewer.getByRole('button', { name: 'Poner en adopción' })).toBeVisible();
  await person.reload();
  await expect(card.getByText('No disponible')).toBeVisible();
  await card.getByRole('button', { name: 'Quitar de favoritos' }).click();
  await expect(person.getByRole('heading', { name: 'Aún no tienes favoritos' })).toBeVisible();

  // Leave the shared local data as it was.
  const admin = await signIn(browser, 'org-admin');
  await admin.goto(`${organization}/pets/${petId}`);
  await admin.getByRole('button', { name: 'Archivar' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Archivar' }).click();
  await expect(admin.getByText('Este peludo está archivado')).toBeVisible();
});
