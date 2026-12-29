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

## Measured and not adopted

These alternatives were built or tested on 2026-12-29 and left out. Measure again when the reason
stops being true.

| Alternative | Result | Decision |
| --- | --- | --- |
| `useActionState` for the organization form | 211 KB of scripts instead of 255 KB, and it works without JavaScript. Every mistake needs a request to be noticed; today the browser reports it at once. | Keep React Hook Form with the shared schema. Consider the alternative for a short public form. |
| Cache for the public catalog | With 20 ms per database round trip, the first byte arrives in 17 ms instead of 127 ms. On the demo, the catalog takes only about 30 ms longer than a page without queries. A cached pet could still be offered after it is adopted or hidden. | Do not cache. Reconsider when that difference exceeds 100 ms. |
| Progressive loading of the catalog | The first text arrives earlier, 36 ms instead of 164 ms, but the main content appears later: 360 ms instead of 164 ms. | Render the complete page. |
| Supabase Realtime for one organization | An organization administrator receives no events: tables are not published and the public key cannot read them. | Leave it out. It would need read policies on private tables, and the bell already updates on each page and when the tab is visible again. |

Page times are medians of 15 local loads of a production build at phone size, without photos. Demo
times are medians of 8 requests.
