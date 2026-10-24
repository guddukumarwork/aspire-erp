This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## MongoDB setup

The ERP stores module data in MongoDB and requires an administrator sign-in.

1. Rotate any MongoDB password that has been shared in chat or elsewhere. Create a MongoDB Atlas database user with `readWrite` access to `aspire_erp` and allow the application host in the Atlas network access list.
2. Copy `.env.example` to `.env.local`. Keep `.env.local` on the server or development machine; it is ignored by Git.
3. Set `MONGODB_URI` to the rotated Atlas connection URI, and set `MONGODB_DB=aspire_erp`.
4. Set `ERP_ADMIN_EMAIL` and a unique `ERP_ADMIN_PASSWORD` of at least 12 characters. Generate a session signing secret of at least 32 characters with:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Put its output in `ERP_SESSION_SECRET`. Do not use a `NEXT_PUBLIC_` prefix for server secrets.
5. Restart the application and sign in with the configured administrator credentials.

The app migrates existing browser records to MongoDB when the matching database record does not exist. Once a database record exists, MongoDB is authoritative and its data replaces that browser's cached copy. Database reads and writes require a signed, HTTP-only administrator session.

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
