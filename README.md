# LetMeCampaign

An unofficial political-opinion and campaign-publicity leaderboard for Nigerian and global politicians. LetMeCampaign does not support any particular party or candidate and is for entertainment only; it is not affiliated with any candidate, party, or government.

## Run locally

```sh
npm install
npm run dev
```

Without Supabase environment variables, the app runs in local-preview mode. Votes, added candidates, and shoutouts remain in that browser only and do not synchronize.

## Enable shared rankings

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/migrations/20261202140000_shared_poll.sql`](./supabase/migrations/20261202140000_shared_poll.sql).
3. In Supabase Authentication settings, enable anonymous sign-ins.
4. Copy the project URL and its publishable/anon key. **Never use the `service_role` key in this frontend.**
5. Add these GitHub Actions repository secrets under **Settings → Secrets and variables → Actions**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Rerun the **Deploy to GitHub Pages** workflow, or push a commit to `main`.

For local development, copy `.env.example` to `.env.local` and fill in the same two values. These client values are public in a browser build; database safety relies on the migration's row-level security and restricted RPC functions.

Votes are recorded once per anonymous Supabase session for each candidate. The database starts with the existing candidates at zero points; subsequent votes update shared rankings. Candidate and shoutout submissions are hidden until reviewed. Review the `candidates` and `shoutouts` tables in Supabase, then set `is_approved` to `true` for acceptable submissions.

Anonymous sessions and rate limits reduce casual abuse but cannot prevent determined vote manipulation. Scores represent activity on this platform, not representative public opinion or an election forecast. Add stronger verification, moderation, and privacy disclosures before relying on the poll at scale.

## Sharing

Candidate links point to that candidate in the leaderboard. Visitors can use the device's native share sheet or share directly to WhatsApp, Facebook, X, and Telegram, or copy a link. Social previews use a general LetMeCampaign share card; candidate-specific previews are not generated.

## Deploy

The GitHub Actions workflow deploys to GitHub Pages when changes are pushed to `main`. The same production build can be checked locally:

```sh
npm run lint
npm run build
```

## Public launch notes

- The `ADSTERRA / MONETAG BANNER SLOT` elements are placeholders; there are no ad scripts or publisher accounts configured. Ad-network acceptance or earnings are not guaranteed.
- Before applying to an ad network, provide the privacy, contact, and other disclosures it requires, and install only approved ad code.
- The poll is an entertainment feature, not a verified survey or endorsement. Review candidate names, submissions, and claims before sharing.
