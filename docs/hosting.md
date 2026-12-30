# Putting ChessTopia online for one player

`npm run dev` needs none of this. Online, there are two extra parts:

- **The login.** `proxy.ts` runs on Vercel before any file is served. The password is the `SITE_PASSWORD` environment variable, at least 12 characters. Without it nobody gets in. Signing in sets a signed cookie for a year. Changing the password and deploying again signs every device out.
- **Syncing.** The save is one private file in Vercel Blob, reached through `api/sync.ts`, which checks the login itself. Devices keep playing offline and merge when they're back. Where two devices played apart, their results are worked out again in the order they were played. The game in progress stays on its own device. The last save of each weekday is kept under `chesstopia/kept/`.

## Steps

1. Create a Vercel project from this repository. The settings come from `vercel.json`.
2. Settings, Environment Variables: add `SITE_PASSWORD`, marked sensitive.
3. Storage: create a **private** Blob store and connect it to the project. Without one, the app works but doesn't sync.
4. Firewall: add a rate limit for the path `/login`, 10 requests per minute per IP. The app slows down guessing too, but each server copy counts for itself.
5. Deploy, and check in a private window that `/`, `/sw.js` and `/api/sync` give nothing away.
6. In the app you've been using: Style, Save a backup. Online: sign in, Style, Restore a backup. Other devices only need to sign in.

## Cost

Within Vercel's free Hobby plan: 1 GB of storage and 2,000 writes a month. The app writes at most about once every 45 seconds while you play. Past the limit, syncing stops until it's reset, and everything stays saved on the device.

## Trying it on this computer

```sh
npm run build
SITE_PASSWORD="a test password" npx tsx scripts/host.ts
```

It serves the built app with the real login and sync code on http://localhost:4180, with the save in a temporary folder.
