This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## MongoDB setup

The ERP stores user accounts in MongoDB and stores location-scoped module data in the `erp_data` collection, except Parts, master records, and warehouse columns, which use dedicated `aspire-erp-parts`, `aspire-erp-master-records`, and `aspire-erp-warehouse-columns` collections. All operational data access requires an authenticated session and a valid active location.

1. Rotate any MongoDB password that has been shared in chat or elsewhere. Create a MongoDB Atlas database user with `readWrite` access to `aspire_erp` and allow the application host in the Atlas network access list.
2. Copy `.env.example` to `.env.local`. Keep `.env.local` on the server or development machine; it is ignored by Git.
3. Set `MONGODB_URI` to the rotated Atlas connection URI, and set `MONGODB_DB=aspire_erp`.
4. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters for the initial administrator record. Generate a session signing secret of at least 32 characters with:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Put its output in `ERP_SESSION_SECRET`. Do not use a `NEXT_PUBLIC_` prefix for server secrets. Run `npm run seed:admin` to create the administrator in MongoDB's `users` collection.
5. Restart the application and sign in with the email and password stored in the `users` collection.

Users can be assigned one or more office locations configured in the Office Location master. At sign-in, a standard user must choose an assigned location; module reads and writes are then restricted server-side to that location. Super Admins can choose any configured office location. Super Admins manage per-user module and View/Add/Edit/Delete rights from Master → User Access; those rights are checked by both the workspace and the data API. Shared department, designation, and office-location lists can be changed by standard users only when the corresponding actions are granted. Warehouse Location options remain available to Incoming Material users, but only Super Admins can change them.

The app loads location-scoped values from MongoDB into an in-memory client cache and writes changes back through `/api/erp-data`. Writes use revisions to reject stale updates instead of silently overwriting newer changes. On data API requests, legacy records for Parts, master records, and warehouse columns are moved from `erp_data` to their dedicated collections; source records are removed only after the destination is verified to contain an equal or newer revision. Existing values in the legacy `erp_state` collection have no location metadata; they are retained untouched and are not exposed through the location-scoped API until an administrator decides how to distribute them.

## Project structure

Route files in `app/` are Next.js entry points. Module screens and their UI live
in `features/`, so route handling stays separate from business-facing modules:

```text
app/
  api/erp-data/route.ts
  accounts/page.tsx
  dashboard/page.tsx
  delivery-details/page.tsx
  incoming-from-ir/page.tsx
  incoming-material/page.tsx
  masters/
  outgoing-customer-hardware/page.tsx
  people/page.tsx
  shipment-details/page.tsx
features/
  accounts/
    components/
    hooks/
    schemas/
    services/
    types/
  dashboard/components/
  delivery-details/components/
  incoming-from-ir/components/
  incoming-material/components/
  masters/components/
  outgoing-customer-hardware/components/
  people/components/
  shipment-details/components/
lib/
  server/
  erp-storage.ts
```

Each `app/**/page.tsx` delegates to its corresponding feature component and
keeps the existing URL. The masters feature also supplies the shared workspace
used by its nested master routes. Shared browser data synchronization is in
`app/erp-data-provider.tsx` and `lib/erp-storage.ts`; MongoDB and authentication
code is in `lib/server/`.

The Accounts feature demonstrates the module data-layer boundaries:
`types/account.ts` defines its records, `schemas/account-schema.ts` validates
saved data, `services/account-api.ts` handles storage events and persistence,
and `hooks/use-account-entries.ts` exposes the reactive snapshot to its UI.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
