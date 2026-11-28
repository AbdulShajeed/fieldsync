# FieldSync

FieldSync is a field service app for teams that work on site. Technicians see the jobs assigned to them, check in with GPS, take photos, collect the customer's signature and close the job. The app keeps working with no signal and syncs when the phone is back online. Admins create jobs and assign them to technicians.

It is a monorepo with a React Native (Expo) app and a Node.js API.

![CI](https://github.com/AbdulShajeed/fieldsync/actions/workflows/ci.yml/badge.svg)

## Features

**Mobile app (apps/mobile)**

- Job list with Active, Done and All filters, read from a local SQLite database
- GPS check-in that shows how far you are from the job address (on site or off site)
- Photos from the camera or gallery, with a note
- Customer signature pad drawn with react-native-svg
- Mark a job complete once there is a check-in and a signature
- Works offline: every action is saved locally first and queued for sync
- Sync screen that shows what is waiting, retries, and lets you retry or discard a failed change
- Live updates over Socket.IO while the app is open
- Push notification when a new job is assigned (needs an EAS project, see below)
- Admin screens to create, assign and cancel jobs
- Light and dark mode, or follow the system setting. Dark mode has its own palette
- Clear states for loading, empty lists and no signal
- Opens a PDF report of the job

**API (apps/api)**

- Express 5 and TypeScript, PostgreSQL through Prisma 7
- JWT sign-in with two roles: admin and technician
- REST endpoints for jobs, check-ins, photos, status and reports
- Sync endpoints: push a batch of offline changes, pull what changed since last time
- Idempotent changes, so a retried request never applies twice
- Version-based conflict handling (details below)
- Socket.IO events when a job changes
- PDF job report with check-ins, photos and the signature
- Input validation with zod on every endpoint
- Seed script with demo users and jobs

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Mobile app (Expo)"]
    UI["Screens<br/>Expo Router"] -->|read| RQ["React Query"]
    RQ --> DB[("SQLite<br/>jobs + outbox")]
    UI -->|user action| ACT["Actions"]
    ACT -->|"1. update job<br/>2. queue change"| DB
    ENG["Sync engine"] -->|read outbox| DB
    ENG -->|save server copy| DB
    SOCK["Socket.IO client"] -->|job changed| ENG
  end

  subgraph Server["API (Node.js)"]
    REST["Express routes<br/>zod validation"]
    SYNC["Sync service<br/>conflict rules"]
    WS["Socket.IO server"]
    PDF["PDF reports"]
    PG[("PostgreSQL<br/>Prisma")]
    REST --> SYNC --> PG
    REST --> PDF --> PG
    SYNC -->|job changed event| WS
  end

  ENG -->|"POST /sync/push<br/>GET /sync/pull"| REST
  WS -->|job:changed| SOCK
  SYNC -.->|new job| PUSH["Expo push service"]
```

### How sync works

1. When a technician does something (check in, add a photo, sign, complete), the app updates the job in SQLite and adds a row to an `outbox` table in the same transaction. The screen updates right away.
2. The sync engine runs when the app comes online, comes to the foreground, every 60 seconds, after each local change, and when the server sends a `job:changed` event.
3. It sends outbox rows to `POST /sync/push` in the order they were made. Each row carries the job `version` the phone had when the change was made.
4. If the request fails because there is no connection, rows stay in the queue with exponential backoff (about 2s, 4s, 8s, up to 5 minutes, with jitter). After 8 failed attempts a row is parked so it does not block the rest.
5. Then it calls `GET /sync/pull?since=<cursor>` to get jobs that changed on the server, and saves them locally. A job that still has queued changes is not overwritten, so you never see your own edit disappear.

```mermaid
sequenceDiagram
  participant T as Technician
  participant App as App (SQLite)
  participant API as API
  T->>App: Check in (offline)
  App->>App: Update job, add to outbox
  Note over App: Phone comes back online
  App->>API: POST /sync/push [CHECK_IN, baseVersion 3]
  API->>API: Lock job row, apply rules, version 3 -> 4
  API-->>App: applied, job v4
  App->>API: GET /sync/pull?since=...
  API-->>App: changed jobs + server time
  App->>App: Save server copies, store cursor
```

### Conflict rules

Every job has a `version` that goes up on each change. If a change arrives with the current version, it is applied as is. If the server has moved on (for example the admin edited the job while the technician was offline), the server merges with simple rules instead of failing:

| Change | Rule when the phone's version is old |
| --- | --- |
| Check-in, photo | Append only. They never conflict. |
| Status | Only moves forward: Assigned, In progress, Completed. An old phone can never move a job back. |
| Notes | Last write wins, using the time the change was made on the phone. |
| Signature | Last write wins. Once a job is completed, the signature is kept. |
| Any change on a cancelled job | Rejected. |

Completing a job needs a signature on the server too, not only in the app. Device clocks can be wrong, so a timestamp later than the server time is capped at the server time.

Each change has an id made on the phone. The server stores the ids it has applied, so if the phone retries after a timeout, it gets the first result back instead of a duplicate check-in or photo.

The rules live in one pure function, `apps/api/src/sync/resolve.ts`, which has its own unit tests.

## Look and feel

The app is made for people working outdoors, so it is high contrast and easy to read at a glance.

- **Colors:** asphalt black, bone paper and one hi-vis lime accent. There is no blue brand color.
- **Type:** Barlow Condensed for titles, Barlow for text and IBM Plex Mono for times, coordinates and codes. Fonts load with expo-font and the splash screen stays up until they are ready.
- **Status colors:** blue for assigned, orange for in progress, teal for completed and grey for cancelled. Priority uses a red rail on the card.
- **Hazard stripe:** a diagonal stripe is used on the login, the splash and the no signal banner.
- **Job detail:** a dark header with the title, customer, address, a map style tile that shows your distance from the site, and call and directions buttons. A progress bar shows five steps: check in, photos, notes, signed and complete.
- **Motion:** buttons and cards press down a little, the progress bar fills, and the tab indicator slides. This uses Reanimated.
- **States:** skeleton cards while loading, an illustrated empty list, and a "No signal" banner when the phone is offline.
- **Dark mode:** a separate dark palette, not just inverted colors.

## Tech stack

| Area | Tools |
| --- | --- |
| Mobile | Expo SDK 58, React Native, TypeScript, Expo Router, React Query, Zustand |
| Offline data | expo-sqlite, NetInfo |
| Look and feel | expo-font with Barlow, Barlow Condensed and IBM Plex Mono, Reanimated 4, react-native-svg |
| Device features | expo-location, expo-image-picker, expo-notifications, react-native-svg, expo-secure-store |
| API | Node.js, Express 5, TypeScript, zod |
| Database | PostgreSQL, Prisma 7 with the `pg` driver adapter |
| Realtime | Socket.IO |
| Reports | PDFKit |
| Testing | Vitest, Supertest |
| Tooling | npm workspaces, ESLint, GitHub Actions, Docker Compose |

## Project structure

```
apps/
  api/
    prisma/            schema, migrations, seed script
    src/
      auth/            sign-in, JWT, role checks
      jobs/            job routes, service and DTOs
      sync/            push and pull routes, conflict rules
      reports/         PDF report
      realtime.ts      Socket.IO server
      push.ts          Expo push notifications
    tests/             unit tests and API route tests
  mobile/
    src/
      app/             screens (Expo Router)
      components/      UI pieces and the signature pad
      db/              SQLite schema and queries
      sync/            sync engine, backoff, local actions
      realtime/        Socket.IO client
    tests/             sync engine unit tests
```

## Run it locally

You need Node.js 22 or newer and PostgreSQL 15 or newer (or Docker).

### 1. Install

```bash
git clone https://github.com/AbdulShajeed/fieldsync.git
cd fieldsync
npm install
```

### 2. Start Postgres and the API

**With Docker**

```bash
docker compose up --build
docker compose exec api npm run db:seed
```

**Without Docker** (Postgres already running)

```bash
cp apps/api/.env.example apps/api/.env   # then edit DATABASE_URL and JWT_SECRET
npm run db:generate -w apps/api
npm run db:deploy -w apps/api
npm run db:seed -w apps/api
npm run dev:api
```

The API runs on http://localhost:4000. Check it with `curl http://localhost:4000/health`.

### 3. Start the app

```bash
cp apps/mobile/.env.example apps/mobile/.env
# Set EXPO_PUBLIC_API_URL to an address your phone can reach,
# for example http://192.168.1.20:4000 (your computer's LAN IP)
# or http://10.0.2.2:4000 for the Android emulator.
npm run dev:mobile
```

Then open it in Expo Go, an emulator or a development build.

You can also run it in a browser with `npm run dev:mobile` and pressing `w`. The web version uses SQLite compiled to WebAssembly and keeps the session in `localStorage`, so use it for development and demos only. Camera and GPS use the browser versions, and push notifications do nothing on web.

### Demo accounts

The seed script creates these local accounts. The password for all of them is `fieldsync123`.

| Role | Email |
| --- | --- |
| Admin | admin@fieldsync.dev |
| Technician | arjun@fieldsync.dev |
| Technician | sara@fieldsync.dev |

### Push notifications

Remote push needs an Expo project id. Run `npx eas-cli init` in `apps/mobile`, use a development build on a real device, and set `EXPO_PUSH_ENABLED=true` for the API. Without that, everything else works and the app simply skips push registration.

## API overview

| Method | Path | Who | What |
| --- | --- | --- | --- |
| POST | `/auth/login` | anyone | Sign in, returns a JWT |
| GET | `/auth/me` | signed in | Current user |
| PUT | `/me/push-token` | signed in | Save or clear the Expo push token |
| GET | `/jobs` | signed in | Technicians see their jobs, admins see all |
| GET | `/jobs/:id` | signed in | One job with check-ins and photos |
| POST | `/jobs` | admin | Create and assign a job |
| PATCH | `/jobs/:id` | admin | Edit, reassign or cancel. Needs `version`, returns 409 if stale |
| GET | `/technicians` | admin | List technicians |
| POST | `/jobs/:id/check-ins` | signed in | Check in (online path) |
| POST | `/jobs/:id/photos` | signed in | Upload a photo as base64 |
| POST | `/jobs/:id/status` | signed in | Change status |
| GET | `/jobs/:id/photos/:photoId` | signed in | Photo file |
| GET | `/jobs/:id/report.pdf` | signed in | PDF report |
| GET | `/jobs/:id/report-link` | signed in | Short-lived link to the PDF for the system browser |
| POST | `/sync/push` | signed in | Apply up to 50 offline changes in order |
| GET | `/sync/pull` | signed in | Jobs changed since a cursor, plus active job ids |

Socket.IO: connect with `auth: { token }` to receive `job:changed` events.

## Tests

```bash
npm run lint
npm run typecheck
npm test
```

- `apps/mobile/tests`: sync engine (ordering, backoff, rebasing, offline handling, dead items), backoff math and local updates. These run in Node with in-memory fakes.
- `apps/api/tests`: conflict rules, distance math, and route tests with Supertest against a real Postgres database. The test setup wipes and migrates the database named in `TEST_DATABASE_URL` (default `fieldsync_test`) and refuses to run if the name does not contain "test".

CI runs all of this on every push with a Postgres service container.

## Screenshots

These were taken from the app running in a browser (Expo web) at a phone size of 390 by 844, against the seeded API with fake data. They show the real screens and the real offline queue and sync. They are not from a physical phone, so fonts and some controls (tab bar, camera, location prompt) look slightly different on iOS and Android.

| Sign in | Jobs | Job detail |
| --- | --- | --- |
| <img src="docs/screenshots/00-login.png" width="220" /> | <img src="docs/screenshots/01-jobs-list.png" width="220" /> | <img src="docs/screenshots/02-job-detail.png" width="220" /> |

| Photo | Signature | Offline, job finished |
| --- | --- | --- |
| <img src="docs/screenshots/03-add-photo.png" width="220" /> | <img src="docs/screenshots/04-signature.png" width="220" /> | <img src="docs/screenshots/05-job-offline-completed.png" width="220" /> |

| Changes waiting to sync | Synced after reconnect | Empty list |
| --- | --- | --- |
| <img src="docs/screenshots/06-sync-offline-queue.png" width="220" /> | <img src="docs/screenshots/07-sync-after-reconnect.png" width="220" /> | <img src="docs/screenshots/15-empty-state.png" width="220" /> |

| Dark mode jobs | Dark mode settings | Admin: new job |
| --- | --- | --- |
| <img src="docs/screenshots/10-jobs-dark.png" width="220" /> | <img src="docs/screenshots/09-settings-dark.png" width="220" /> | <img src="docs/screenshots/12-admin-new-job.png" width="220" /> |

More are in [docs/screenshots](docs/screenshots). This is a PDF report generated by the API from seeded data:

<img src="docs/sample-report.png" alt="Sample PDF job report" width="420" />

## Roadmap

- Screenshots from a real device and a short demo video
- Admin web dashboard with a map of jobs and technicians
- Store photos in S3-compatible storage instead of the API's disk
- Compress photos on the device before queueing them
- Background sync with expo-background-task
- Offline job creation for admins
- Refresh tokens and rate limiting on sign-in
- End-to-end tests with Maestro

## License

MIT. See [LICENSE](LICENSE).
