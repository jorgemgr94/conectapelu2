# Building an operation

Organizations are the reference for every list, form and status change. Copy their structure.

| Part | Reference |
| --- | --- |
| Reads | [`src/server/queries/organizations.ts`](../src/server/queries/organizations.ts) |
| Input rules | [`src/lib/schemas/organization.ts`](../src/lib/schemas/organization.ts) |
| Changes | [`src/app/actions/organizations.ts`](../src/app/actions/organizations.ts) |
| Form | [`src/components/organizations/organization-form.tsx`](../src/components/organizations/organization-form.tsx) |
| Tests | [`src/app/actions/organizations.db.test.ts`](../src/app/actions/organizations.db.test.ts) |

## Reads

- Put them in `src/server/queries/`. They are not server actions, so the browser cannot call them.
- Call an access check on the first line, even if the page already did.
- Filter by organization in SQL, never after loading the rows.
- Use `paginate` for lists, and `oneOf`, `textParam` and `pageParam` for address parameters.

## Indexes

Add one only for a query that exists. Compare `explain (analyze, buffers)` before and after, with
enough rows for a full scan to hurt. PostgreSQL does not index foreign keys by itself, and an index on
two columns serves a filter on the first one only.

## Changes

Every exported action is a public entry point. Inside `runAction`, in this order:

1. Check access with `requireAppAdmin` or `requireOrganizationRole`.
2. Validate each argument with `parseInput` and a strict schema. Unknown fields are rejected.
3. Compare the `version` the person was editing. Zero updated rows means `conflict` or `not_found`.
4. Record role, status and membership changes with `recordAudit`, in the same transaction.

Throw `ActionError` for expected failures. Anything else reaches the browser as `unexpected`, without
details. Archive or change a status instead of deleting.

Give every form handled with `onSubmit` a `method="post"`. If it is sent before the page is
interactive, the browser submits it alone, and its default method writes the fields in the address.
A test checks it.

## Errors

Actions return codes, not sentences. `useActionError` shows the message for the result, and
`FormMessage` the one for each field. Add new codes to `ActionErrors` or `FormErrors` in both files
of `messages/`.

## Tests

Run against PostgreSQL with `signInAs` and the factories in `src/test/`. Cover, at least: no session,
insufficient role, another organization's record, invalid and unknown fields, and two simultaneous
edits. Check that refused operations change nothing.
