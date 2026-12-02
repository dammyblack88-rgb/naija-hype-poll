# LetMeCampaign

An unofficial political public-opinion and campaign-publicity leaderboard for Nigerian and global politicians. LetMeCampaign does not support any particular party or candidate; it is a platform where everyone can campaign. It is for entertainment and engagement only and is not affiliated with any candidate, party, or government.

## Run locally

```sh
npm install
npm run dev
```

## Shared poll setup

The app uses Supabase for accounts and shared data. Apply the migration in `supabase/migrations/20261202100000_init_shared_poll.sql` to a new Supabase project using the Supabase SQL Editor. It creates the initial leaderboard, row-level access rules, one-vote-per-account constraints, and pending-review queues.

Create a local `.env` file from `.env.example` and set:

- `VITE_SUPABASE_URL`: the project URL.
- `VITE_SUPABASE_ANON_KEY`: the project's public anon/publishable key. Never use a service-role key in the browser or Netlify environment.

In Supabase Authentication settings:

1. Enable email/password sign-up and require email confirmation.
2. Set the site URL and allowed redirect URLs to the local development URL and the final Netlify domain.
3. Configure an SMTP provider before launch so account confirmation emails can be delivered reliably.
4. Create an administrator account, then set its `app_metadata` field to `{"poll_admin": true}` using a trusted Supabase admin tool. Sign out and back in to refresh the account token. Never grant this role from client-side code.

Signed-in accounts can vote once for each candidate. Candidate and shoutout submissions are private until an administrator approves them in the Admin Review section. Database row-level security enforces these rules; the frontend anon key is public by design. Account-based voting reduces duplicate votes, but it does not prevent people creating multiple accounts.

## Deploy to Netlify

The repository includes `netlify.toml` with the Vite build command, `dist` publish directory, and SPA fallback.

1. Push this project to a Git repository and import it into Netlify.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Netlify site's environment variables for the production deploy context.
3. Deploy, then add the resulting Netlify URL to Supabase's allowed authentication redirect URLs and site URL.
4. Trigger a new Netlify deploy after changing environment variables.

The production build can be checked locally with `npm run build`. Lint with `npm run lint`.

## Launch limitations and disclosures

- Votes and approved content are shared through Supabase; email/account services and database availability are required for participation.
- This is an entertainment poll, not a representative survey or verified measure of public opinion.
- Community submissions require active administrator review. Establish moderation coverage and response procedures before inviting public use.
- Configure and test account confirmation email delivery and the production domain before announcing the site.
- The `ADSTERRA / MONETAG BANNER SLOT` elements are placeholders only; no advertising scripts or publisher accounts are configured. Ad-network acceptance cannot be guaranteed. Before applying, provide privacy and consent disclosures required by the selected networks and regions, verify the site with each publisher, and install approved ad code and required files such as `ads.txt`.

## Checks

```sh
npm run lint
npm run build
```
