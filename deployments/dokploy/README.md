# Plivix Tasks on Dokploy

Live at https://task.plivix.tech, Dokploy project "Plivix Products", service "plivix-task".
Based on Plane v1.5.3 (Community Edition, AGPL-3.0: people who use a changed version must be able
to get its source, which this public repository does). Never commit a password or key here.

## Making a change

1. Work on `develop`, then merge it into `main`. Every push to `main` goes live.
2. `.github/workflows/plivix-release.yml` builds six images on GitHub's machines and pushes them to
   `ghcr.io/<owner>/<repository>` (now `ghcr.io/plivix-technologies/plivix-task`). The package has to be public. The server never builds.
3. It then writes the new image names to the branch `deploy`. Dokploy follows that branch and
   pulls the images. Don't edit `deploy` by hand.

People keep working during a release. `plane-proxy` stays up, and while a service is replaced, requests
wait up to a minute for the new one; after that, a page says that Tasks is updating and opens again by
itself. Only a change to the routes (`caddyfile` in the compose file) replaces `plane-proxy` too: then the
whole site is away for a few seconds, with Traefik's bare "404 page not found". Save those for a quiet hour.

To go back to an earlier version, revert the commit on `main`. A change to the database
(a Django migration) isn't undone by that.

## The Plivix look

- Colors and font: `packages/tailwind-config/plivix.css`, which only changes token values.
- Logo: `packages/blocks/src/icons/brand/plane-logo.tsx` and `plane-lockup.tsx`. Icons are PNG files
  in `apps/*/app/assets/favicon`, `apps/web/app/assets/icons` and `apps/web/public/icons`.
- Name: `packages/constants/src/metadata.ts`. `packages/i18n/src/core/instance.ts` puts it in all
  translated texts, so the translation files stay as Plane ships them.
- Keep the copyright headers, `LICENSE`, `COPYRIGHT.txt`, and the "Source code" links on the
  sign-in page, in the help menu and, on a phone, under More. The AGPL asks for them.

## The ClickUp-like interface

What Plivix added sits in its own files, so a newer Plane touches as little of it as possible:

- `apps/web/components/plivix`: sidebar, header with view tabs, list columns, home cards, planner, teams, docs, phone
  screens. Plane's own components call these.
- `packages/i18n/src/core/plivix-words.ts`: Plane says project, module, cycle; the team reads space, list, sprint.
  The database and the API keep Plane's names, so `/api/v1` and the links to tasks stay the same.
- `apps/api/plane/plivix`: folders, teams, checklists, repeating tasks, custom fields, automations, chat and the
  phones that get notifications, in tables that start with `plivix_` (their migrations run on their own at a release).
- Repeating tasks: when a task that repeats is done, the worker opens it again or makes a new copy (`repeat.py`). It is
  started from `bgtasks/issue_activities_task.py`.
- Automations: "Automate" at the top of a space, for its admins. `automation.py` runs them in the worker after a change,
  and at 08:00 in the space's time zone for tasks that are due. What an automation changes does not start another one.
- Chat: channels and direct messages in the sidebar (`chat.py`, `components/plivix/chat`). The app asks for new messages
  every 4 seconds while a channel is open. Phones are told about direct messages, mentions and replies (`chat_push.py`).
  Nobody but its members sees a private channel or a conversation, workspace admins included.
- Goals: `goals.py`, `components/plivix/goals`. A goal is as far as the average of its targets. A target of the type "Tasks"
  counts the done tasks of its lists each time it is shown. Only its owners and who made it see a private goal.
- Whiteboards: `whiteboards.py`, `components/plivix/whiteboards`. They are drawn with Excalidraw (MIT licence). An open board
  sends only what changed and asks for changes every 2.5 seconds, so that several people can draw at once. Its fonts come
  with the app (`excalidraw-fonts-plugin.ts`). "Create task" makes a task of a shape and links the shape to it.
- Office: `office.py`, `components/plivix/office`. Everyone has an office, and there are rooms for the team. The app says every
  5 seconds that the person is there; who is not heard of for 90 seconds is gone. Doors are open, "knock first" or closed. Guests
  don't see the office. Calls need the media server, see "Calls" below.
  The floor is drawn in 3D with three.js (MIT licence) in `components/plivix/office/scene`, from simple shapes and without
  picture files. It draws only when something changes. Without WebGL, and next to a call, the same rooms are a list.
- Meetings: `meetings.py`. A meeting that repeats gets its next one from the worker, which also sends the reminders.
- Reports, tab "Dashboard": `components/plivix/reports`. It counts the tasks that the person can open.
- Plivix Monitor: `monitor.py` (sign-in with the account here, and who may see whose time), `monitor_account.py` (its account
  in `/api/v1`: reads every space of one workspace, and changes only the links of tasks), `components/plivix/time`. See below.
  `monitor_notice.py` delivers what the Monitor asks of people, such as to start their timer: to their devices, and as a
  card in the open app for two hours (`live/monitor-notice.tsx`).
- Details of people: `people.py`, `components/plivix/people`. An admin edits the names, picture and job title of a
  member. Not the email or password, and not the names of someone who is also in a workspace the admin doesn't manage.
- Time: opens Plivix Monitor. Its address, `VITE_TIME_TRACKING_URL`, is set in `plivix-release.yml` and goes into the build.
- Notifications on phones: `web_push.py`. Its key comes from `SECRET_KEY`: with a new `SECRET_KEY`, people turn
  notifications on again.
- `apps/web/public/sw.js` and `manifest.json`: the app on the Home Screen. `apps/android`: the Android app.

## The connector for Claude

`apps/mcp` lets Claude (and Claude Code) read and manage tasks. In Claude: Settings, Connectors, add a
custom connector with the address `https://task.plivix.tech/mcp`, sign in, and pick a workspace.

- The tools come from Plane's package `plane-mcp-server` (MIT), pinned in `requirements.txt`. Its own
  sign-in needs Plane's paid editions, so `server.py` has one. Tools for paid features are left out.
- Claude can do what that person can do in Plane, not more. The connection is a personal access token
  named "Claude connector" in their profile settings; deleting it there cuts the connection.
- Connections are kept encrypted in `plane-redis`, database 1. If that is lost, people connect again.
- Only Claude and programs on the person's own computer may connect: other addresses are refused.

## Calls

Audio, video and screens go through LiveKit (Apache-2.0), the service `plane-livekit`. It is off until all of this is done:

1. Open TCP 7881 and UDP 7882 in the firewall of the server. Without them people can join, but hear and see nobody.
2. In Dokploy, Environment: `COMPOSE_PROFILES=calls`, `LIVEKIT_IP` (the public IPv4 address of the server) and
   `LIVEKIT_API_SECRET` (random, at least 32 letters and digits). Then deploy.

To turn calls off, remove the three settings and deploy, and stop the container if it still runs. Rooms and meetings stay.
Calls are encrypted between each person and the server, and nothing is recorded.

## Plivix Monitor

People open the Monitor with "Time" and are signed in with their account here. Off until `PLIVIX_MONITOR_KEY` is set:

1. Make a random key of at least 32 letters and digits. Set the same key in the environment of the Monitor and here.
2. `PLIVIX_MONITOR_URL` is `https://monitor.plivix.tech` unless you set another one.
3. `PLIVIX_MONITOR_WORKSPACE` is the slug of the workspace that the Monitor belongs to. Empty: the first workspace.

The owner of the workspace chooses in Settings, "Time access", who sees whose time and screen. Other admins can't. A new key
in both places cuts off the old one at once.

## Moving to another repository

1. Copy all branches to the new repository and make `main` its default branch. It has to stay public (AGPL).
2. Put its address in `SOURCE_CODE_URL` in `packages/constants/src/metadata.ts` and push to `main`.
3. When the release has run, make the new package public.
4. In Dokploy, change the repository of the existing service "plivix-task" (branch `deploy`, same compose path) and deploy.
   Never make a new service for it: the database and the files belong to this one.

## Taking a newer Plane

```bash
git remote add upstream https://github.com/makeplane/plane   # once
git fetch upstream tag v1.6.0
git switch develop && git merge v1.6.0
```

Put the new version in the six `makeplane/plane-*` lines of `docker-compose.yml`, compare its
`caddyfile` with `apps/proxy/Caddyfile.ce`, and compare the services with
`deployments/cli/community/docker-compose.yml`. Then push, and merge into `main` once it works.

## Settings (Dokploy, Environment)

`APP_DOMAIN`, `SECRET_KEY`, `LIVE_SERVER_SECRET_KEY`, `POSTGRES_PASSWORD`, `RABBITMQ_PASSWORD`,
`MINIO_USER`, `MINIO_PASSWORD`, `SETUP_CODE`. Optional: `FILE_SIZE_LIMIT` in bytes (10 MB),
`GUNICORN_WORKERS` (2), `ENABLE_SIGNUP` (0, only read on the very first start), and those under "Calls" and
"Plivix Monitor".

- `POSTGRES_PASSWORD` and `RABBITMQ_PASSWORD` are only read when their volume is first created.
- Keep a copy of `SECRET_KEY`: saved passwords in the database (such as SMTP) can't be read without it.
- The first admin account can only be made through `https://<domain>/setup/<SETUP_CODE>`.

Email goes through the Dokploy service "Mail Service": `ENABLE_SMTP=1`, `EMAIL_HOST=plivix-mail`,
`EMAIL_PORT=587`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_FROM`. Plane copies these to its
database on the very first start; after that, change them in `/god-mode`, Email.

## Backups

- Database: Dokploy, Backups tab, service `plane-db`, daily 00:00 UTC, keep 7. Restore on that tab.
- Uploaded files: Volume Backups tab, volume `<app>_uploads`, daily 00:15 UTC, keep 7.
- Before each deploy, `plane-snapshot` also saves the database to the `snapshots` volume on the
  server. Those copies are never deleted automatically.
- Never use "delete volumes" or a deploy with fresh volumes.
