# Wallet Vault

Personal manual savings tracker. Vercel hosts the static app and Supabase stores a private wallet per authenticated user. No PhonePe or bank credentials are required.

## Deployment

1. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Vercel's production environment. Never use a service-role/secret key.
2. Apply `db/wallets.sql` once to your Supabase project. It enables RLS and permits users only their own rows. This migration has already been applied to the original Wallet Vault database.
3. In Supabase Authentication → URL Configuration, set Site URL to the production Vercel address and allow that address as a redirect URL.
4. Deploy on Vercel. Use the same email and password on every device. Confirm your signup email if required.
5. From the original Wallet Vault, export Settings → Back up JSON; in the new app, sign in and restore that file once. Verify the balance and wait until Synced. Do not import the same backup a second time unless intentionally replacing the entire wallet.

For local builds: `npm ci`, set the two environment variables, `npm run build`, serve `dist/` with any static HTTP server. The CSP in vercel.json is restricted to the original project's Supabase URL; update it if using a different project.

Sync checks every seven seconds while the app is visible and on focus/online. Changes use revision-checked updates and merge independent changes. Conflicts prompt for a choice and allow backup of both versions. Browser caches retain pending changes; export backups regularly. Wallet records are manual, not the actual PhonePe balance.
