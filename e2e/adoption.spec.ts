import { expect, test } from '@playwright/test';
import { signIn } from './session';

const organization = '/org/refugio-esperanza';

test('a person asks for a pet, and a reviewer approves and completes the adoption', async ({
  browser,
  page: visitor,
}) => {
  const name = `Adopción ${Date.now().toString(36)}`;
  const [reviewer, person, other, member] = await Promise.all(
    ['reviewer', 'person', 'person-2', 'member'].map((account) => signIn(browser, account)),
  );

  await reviewer.goto(`${organization}/pets/new`);
  await reviewer.getByLabel('Nombre').fill(name);
  await reviewer.getByRole('button', { name: 'Agregar peludo' }).click();
  await reviewer.getByRole('button', { name: 'Pasar a revisión' }).click();
  await reviewer.getByRole('button', { name: 'Poner en adopción' }).click();
  await expect(reviewer.getByRole('button', { name: 'Reservar' })).toBeVisible();
  const petId = new URL(reviewer.url()).pathname.split('/').pop();

  for (const page of [person, other]) {
    await page.goto(`/pets/${petId}`);
    await page.getByRole('link', { name: 'Quiero adoptar' }).click();
    await page.getByLabel('Teléfono').fill('55 1234 5678');
    await page.getByLabel('¿Por qué quieres adoptar').fill('Tenemos patio y tiempo para pasear.');
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await page.waitForURL('**/user/requests');
  }
  const ownRequest = (page: typeof person) => page.getByRole('listitem').filter({ hasText: name });
  await expect(ownRequest(person)).toContainText('Enviada');

  await reviewer.goto('/user/notifications');
  await expect(reviewer.getByText(`Nueva solicitud para adoptar a ${name}`)).toHaveCount(2);

  // Contact data is not for members, not even with the address.
  expect((await member.goto(`${organization}/requests`))?.status()).toBe(404);

  await reviewer.goto(`${organization}/requests?search=${encodeURIComponent(name)}`);
  await reviewer.getByRole('link', { name: 'Paula Adoptante' }).click();
  await expect(reviewer.getByText('Tenemos patio y tiempo para pasear.')).toBeVisible();
  await reviewer.getByRole('button', { name: 'Aprobar', exact: true }).click();
  await reviewer
    .getByRole('dialog')
    .getByRole('button', { name: 'Aprobar', exact: true })
    .click();
  await expect(reviewer.getByText('Aprobada')).toBeVisible();
  expect((await visitor.goto(`/pets/${petId}`))?.status()).toBe(404);
  await person.reload();
  await expect(ownRequest(person)).toContainText('Aprobada');

  await reviewer.getByRole('button', { name: 'Completar adopción' }).click();
  await reviewer
    .getByRole('dialog')
    .getByRole('button', { name: 'Completar adopción' })
    .click();
  await expect(reviewer.getByText('Adopción completada')).toBeVisible();
  await person.goto('/user/notifications');
  await expect(person.getByText(`Aprobaron tu solicitud para adoptar a ${name}`)).toBeVisible();
  await person.getByRole('link', { name: `¡Adoptaste a ${name}!` }).click();
  await person.waitForURL('**/user/requests');
  await expect(ownRequest(person)).toContainText('Adopción completada');
  await person.goto('/user/notifications');
  await person.getByRole('button', { name: 'Marcar como leídos' }).click();
  await expect(person.getByRole('link', { name: 'Avisos sin leer: 0' })).toBeVisible();
  await other.reload();
  await expect(ownRequest(other)).toContainText('No aprobada');

  // Leave the shared local lists as they were.
  const admin = await signIn(browser, 'org-admin');
  await admin.goto(`${organization}/pets/${petId}`);
  await admin.getByRole('button', { name: 'Archivar' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Archivar' }).click();
  await expect(admin.getByText('Este peludo está archivado')).toBeVisible();
});
