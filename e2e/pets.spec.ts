import { expect, test } from '@playwright/test';
import { signIn } from './session';

const pets = '/org/refugio-esperanza/pets';

test('a reviewer creates, edits and publishes a pet', async ({ browser, page: visitor }) => {
  const name = `Prueba ${Date.now().toString(36)}`;
  const reviewer = await signIn(browser, 'reviewer');

  await reviewer.goto(`${pets}/new`);
  await reviewer.getByLabel('Nombre').fill(name);
  await reviewer.getByRole('button', { name: 'Agregar peludo' }).click();
  await expect(reviewer.getByRole('heading', { name })).toBeVisible();
  const id = new URL(reviewer.url()).pathname.split('/').pop();

  await reviewer.getByRole('link', { name: 'Editar' }).click();
  await reviewer.getByLabel('Color').fill('Miel');
  await reviewer.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(reviewer.getByText('Miel')).toBeVisible();

  expect((await visitor.goto(`/pets/${id}`))?.status()).toBe(404);
  await reviewer.getByRole('button', { name: 'Pasar a revisión' }).click();
  await reviewer.getByRole('button', { name: 'Poner en adopción' }).click();
  await expect(reviewer.getByRole('button', { name: 'Reservar' })).toBeVisible();

  expect((await visitor.goto(`/pets/${id}`))?.status()).toBe(200);
  await expect(visitor.getByRole('heading', { level: 1, name })).toBeVisible();
  await visitor.goto(`/pets?search=${encodeURIComponent(name)}`);
  await expect(visitor.getByText(name).first()).toBeVisible();

  // Leave the shared local data as it was.
  const admin = await signIn(browser, 'org-admin');
  await admin.goto(`${pets}/${id}`);
  await admin.getByRole('button', { name: 'Archivar' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Archivar' }).click();
  await expect(admin.getByText('Este peludo está archivado')).toBeVisible();
  expect((await visitor.goto(`/pets/${id}`))?.status()).toBe(404);
});
