import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { adoptionRequestsTable, auditEventsTable, type Organization, petsTable } from '@/db/schema';
import { adoptionRequestStatuses } from '@/lib/adoption-requests';
import {
  countOrganizationRequests,
  getOrganizationRequest,
  listOrganizationRequests,
} from '@/server/queries/adoption-requests';
import {
  addMember,
  createAdoptionRequest,
  createOrganization,
  createPet,
  createUser,
} from '@/test/factories';
import { waitForBlockedQuery } from '@/test/locks';
import { signInAs } from '@/test/session';
import { reviewAdoptionRequest, submitAdoptionRequest } from './adoption-requests';
import { changePetStatus, setPetArchived } from './pets';

let organization: Organization;
let pet: Awaited<ReturnType<typeof createPet>>;
beforeEach(async () => {
  organization = await createOrganization();
  pet = await createPet(organization);
});

const request = async (status: (typeof adoptionRequestStatuses)[number] = 'submitted') =>
  createAdoptionRequest(pet, await createUser(), { status });
const statuses = async (...items: { id: string }[]) => {
  const rows = await db.query.adoptionRequestsTable.findMany({
    where: eq(adoptionRequestsTable.petId, pet.id),
  });
  return items.map(({ id }) => rows.find((row) => row.id === id)?.status);
};
const petStatus = async () =>
  (await db.query.petsTable.findFirst({ where: eq(petsTable.id, pet.id) }))?.status;
const review = (item: { id: string }, status: string) =>
  reviewAdoptionRequest(organization.slug, item.id, status);
const signInWithRole = async (role: 'member' | 'reviewer' | 'org_admin') =>
  signInAs((await addMember(organization, role)).user);

describe('access', () => {
  it('hides requests from a member and from the person who sent them', async () => {
    const item = await request();
    for (const [user, code] of [
      [(await addMember(organization, 'member')).user, 'forbidden'],
      [{ id: item.userId }, 'not_found'],
    ] as const) {
      signInAs(user);
      expect(await review(item, 'approved')).toMatchObject({ code });
      for (const read of [
        () => listOrganizationRequests(organization.slug),
        () => countOrganizationRequests(organization.slug),
        () => getOrganizationRequest(organization.slug, item.id),
      ]) {
        await expect(read()).rejects.toMatchObject({ code });
      }
    }
    expect(await statuses(item)).toEqual(['submitted']);
  });

  it('does not reach another organization, even with the id', async () => {
    const item = await request();
    const other = await createOrganization();
    signInAs((await addMember(other, 'org_admin')).user);
    expect(await review(item, 'approved')).toMatchObject({ code: 'not_found' });
    expect(await reviewAdoptionRequest(other.slug, item.id, 'approved')).toMatchObject({
      code: 'not_found',
    });
    expect(await getOrganizationRequest(other.slug, item.id)).toBeNull();
    expect((await listOrganizationRequests(other.slug)).data).toEqual([]);
  });

  it('shows a reviewer the requests of the organization', async () => {
    const item = await request();
    await request('withdrawn');
    await signInWithRole('reviewer');
    expect(await countOrganizationRequests(organization.slug)).toEqual({
      all: 2,
      byStatus: { submitted: 1, withdrawn: 1 },
    });
    const { data } = await listOrganizationRequests(organization.slug, {
      filters: { status: 'submitted' },
    });
    expect(data).toMatchObject([{ id: item.id, petName: 'Luna' }]);
    for (const [search, total] of [
      ['lun', 2],
      ['test person', 2],
      [item.userId, 1],
      ['%', 0],
    ] as const) {
      const found = await listOrganizationRequests(organization.slug, { filters: { search } });
      expect(found.pagination.total, search).toBe(total);
    }
    expect(await getOrganizationRequest(organization.slug, item.id)).toMatchObject({
      request: { message: item.message },
      pet: { status: 'active' },
    });
  });
});

describe('review', () => {
  beforeEach(() => signInWithRole('reviewer'));

  it('reserves, completes and closes the other requests', async () => {
    const chosen = await request();
    const other = await request('in_review');
    const withdrawn = await request('withdrawn');

    expect(await review(chosen, 'in_review')).toMatchObject({ ok: true });
    expect(await review(chosen, 'approved')).toMatchObject({ ok: true });
    expect([await petStatus(), ...(await statuses(chosen, other))]).toEqual([
      'reserved',
      'approved',
      'in_review',
    ]);

    expect(await review(chosen, 'completed')).toMatchObject({ ok: true });
    expect(await petStatus()).toBe('adopted');
    expect(await statuses(chosen, other, withdrawn)).toEqual([
      'completed',
      'rejected',
      'withdrawn',
    ]);
    const events = await db.query.auditEventsTable.findMany({
      where: eq(auditEventsTable.entityId, other.id),
    });
    expect(events).toMatchObject([{ change: { from: 'in_review', to: 'rejected' } }]);
  });

  it('lets only one of two simultaneous approvals win', async () => {
    const [first, second] = [await request(), await request()];
    const results = await Promise.all([review(first, 'approved'), review(second, 'approved')]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({ code: 'conflict' });
    expect((await statuses(first, second)).sort()).toEqual(['approved', 'submitted']);
    expect(await petStatus()).toBe('reserved');
  });

  it('refuses an approval that was waiting while the person withdrew', async () => {
    const item = await request();
    let approval: ReturnType<typeof review> | undefined;
    await db.transaction(async (tx) => {
      await tx.select().from(petsTable).where(eq(petsTable.id, pet.id)).for('update');
      approval = review(item, 'approved');
      await waitForBlockedQuery();
      await tx
        .update(adoptionRequestsTable)
        .set({ status: 'withdrawn' })
        .where(eq(adoptionRequestsTable.id, item.id));
    });
    expect(await approval).toMatchObject({ code: 'conflict' });
    expect([await petStatus(), ...(await statuses(item))]).toEqual(['active', 'withdrawn']);
  });

  it('puts the pet back up for adoption when an approval is reversed', async () => {
    const item = await request();
    await review(item, 'approved');
    expect(await review(item, 'rejected')).toMatchObject({ ok: true });
    expect([await petStatus(), ...(await statuses(item))]).toEqual(['active', 'rejected']);
  });

  it('refuses every other change, and leaves pet and request as they were', async () => {
    const allowed = ['submitted>in_review', 'submitted>approved', 'submitted>rejected'];
    allowed.push('in_review>approved', 'in_review>rejected');
    for (const from of adoptionRequestStatuses.filter((status) => status !== 'approved')) {
      for (const to of adoptionRequestStatuses) {
        if (allowed.includes(`${from}>${to}`)) continue;
        const item = await request(from);
        expect(await review(item, to), `${from} to ${to}`).toMatchObject({ code: 'conflict' });
        expect(await statuses(item)).toEqual([from]);
      }
    }
    expect(await petStatus()).toBe('active');
  });

  it('does not approve a request for a pet that is not up for adoption', async () => {
    const item = await request();
    await changePetStatus(organization.slug, pet.id, 'in_review');
    expect(await review(item, 'approved')).toMatchObject({ code: 'conflict' });
    expect(await statuses(item)).toEqual(['submitted']);
  });
});

describe('when the pet changes by hand', () => {
  beforeEach(() => signInWithRole('org_admin'));

  it('closes the requests of a pet adopted outside the application', async () => {
    const item = await request();
    await changePetStatus(organization.slug, pet.id, 'adopted');
    expect(await statuses(item)).toEqual(['rejected']);
  });

  it('completes the approved request when the reserved pet is adopted', async () => {
    const [chosen, other] = [await request(), await request()];
    await review(chosen, 'approved');
    await changePetStatus(organization.slug, pet.id, 'adopted');
    expect(await statuses(chosen, other)).toEqual(['completed', 'rejected']);
  });

  it('returns the approved request to review when the reservation is released', async () => {
    const item = await request();
    await review(item, 'approved');
    await changePetStatus(organization.slug, pet.id, 'active');
    expect(await statuses(item)).toEqual(['in_review']);
    expect(await review(item, 'approved')).toMatchObject({ ok: true });
  });

  it('closes the requests of an archived pet', async () => {
    const item = await request('in_review');
    await setPetArchived(organization.slug, pet.id, true);
    expect(await statuses(item)).toEqual(['rejected']);
  });

  it('never leaves an open request when it is sent while the pet is adopted', async () => {
    const person = await createUser();
    const admin = (await addMember(organization, 'org_admin')).user;
    const input = {
      phone: '5512345678',
      home: 'house',
      hasOtherPets: false,
      message: 'Tenemos tiempo y espacio.',
    };
    signInAs(person);
    const sending = submitAdoptionRequest(pet.id, input);
    signInAs(admin);
    await Promise.all([sending, changePetStatus(organization.slug, pet.id, 'adopted')]);
    const open = (
      await db.query.adoptionRequestsTable.findMany({
        where: eq(adoptionRequestsTable.petId, pet.id),
      })
    ).filter((row) => row.status !== 'rejected');
    expect(open).toEqual([]);
  });
});
