# Putting ChessTopia online for one player

`npm run dev` needs none of this. Online, there are two extra parts:

- **The login.** `proxy.ts` runs on Vercel before any file is served. The password is the `SITE_PASSWORD` environment variable, at least 12 characters. Without it nobody gets in. Signing in sets a signed cookie for a year. Changing the password and deploying again signs every device out.
- **Syncing.** The save is one private file in Vercel Blob, reached through `api/sync.ts`, which checks the login itself. Devices keep playing offline and merge when they're back. Where two devices played apart, their results are worked out again in the order they were played. The game in progress stays on its own device. The last save of each weekday is kept under `chesstopia/kept/`.

## Steps

The site is built from `main`. Importing the repository on Vercel's "New Project" page publishes it straight away, before there's a password or a store. So start with an empty project, connect GitHub last, and let the next merge into `main` be the first deployment.

1. Create an empty project, which publishes nothing: `vercel project add chesstopia`.
2. In its settings:
   - Environment Variables: add `SITE_PASSWORD`, marked sensitive.
   - Build and Deployment, Ignored Build Step: **Only build production**. No other branch gets a page of its own.
   - Deployment Protection: check that Vercel Authentication is on with Standard Protection, the default. Anything but the real address then needs your Vercel account.
3. Storage: create a **private** Blob store and connect it to the project. Without one, the app works but doesn't sync.
4. Firewall: add a rate limit for the path `/login`, 10 requests per minute per IP. The app slows down guessing too, but each server copy counts for itself.
5. Go online:
   - Settings, Git: connect the repository. Leave `main` as the production branch. Connecting publishes nothing by itself.
   - Merge into `main`. That's the first deployment, and every later merge updates the app. If `main` was already merged before you connected, start the first one yourself: Deployments, Create Deployment, `main`.
   - In a private window, check that `/`, `/sw.js` and `/api/sync` give nothing away. Under Deployments there should be only this one.
6. In the app you've been using: Style, Save a backup, and keep that file. Online: sign in and, on the first page, choose "Start at 1500 and bring your mistake puzzles" and pick the file. Or choose "Bring everything" to carry on with the old games and ratings. The mistake puzzles can also be added later, under Style. Other devices only need to sign in.
7. Play one more game and check that it shows up on the second device. The first save only creates the file. The second one tests that it can be updated.

From then on, play at the online address on the laptop too. The copy on `localhost:5173` never syncs.

## Cost

Within Vercel's free Hobby plan: 1 GB of storage and 2,000 writes a month. While you play, the app writes at most once every 10 minutes, plus once when you leave it with something new. Four hours of play a day come to about 750 writes a month, plus those. Going over it locks the store for 30 days. Syncing stops for that time, and everything stays saved on each device.

## Trying it on this computer

```sh
npm run build
SITE_PASSWORD="a test password" npx tsx scripts/host.ts
```

It serves the built app with the real login and sync code on http://localhost:4180, with the save in a temporary folder.
