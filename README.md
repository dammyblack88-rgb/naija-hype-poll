# LetMeCampaign

An unofficial political-opinion and campaign-publicity leaderboard for Nigerian and global politicians. LetMeCampaign does not support any particular party or candidate and is for entertainment only; it is not affiliated with any candidate, party, or government.

## Run locally

```sh
npm install
npm run dev
```

## Beta behavior

This is a static, browser-only beta. No account or database is required. Votes, added candidates, and shoutouts are saved in the current browser's local storage; other visitors and devices will not see them. Clearing browser data resets them. Starting scores are demo values, not verified public-opinion data.

Because participation is browser-local, this is not a shared or representative worldwide poll. A future globally shared version would require a backend and protections against spam and vote manipulation.

## Deploy

Import the repository into Vercel or Netlify. No environment variables or database setup are needed. Use the Vite preset, build command `npm run build`, and output directory `dist`.

The production build can be checked locally with `npm run build`. Lint with `npm run lint`.

## Public launch notes

- The `ADSTERRA / MONETAG BANNER SLOT` elements are placeholders; there are no ad scripts or publisher accounts configured. Ad-network acceptance or earnings are not guaranteed.
- Before applying to an ad network, provide the privacy, contact, and other disclosures it requires, and install only the approved ad code.
- The poll is an entertainment feature, not a verified survey or endorsement. Review candidate names and claims before sharing.
