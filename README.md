<div align="center">
  <img src="chorestar-mark.svg" width="92" alt="ChoreStar logo">
  <h1>ChoreStar</h1>
  <p><strong>A calm, shared household board for chores, schedules, points, and rewards.</strong></p>
  <p>Designed for an Amazon Echo Show 15. Equally useful from a phone.</p>

  <p>
    <a href="https://github.com/notfixingit3/chorestar/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/notfixingit3/chorestar/actions/workflows/ci.yml/badge.svg"></a>
    <a href="https://github.com/notfixingit3/chorestar/actions/workflows/docker-publish.yml"><img alt="Build status" src="https://github.com/notfixingit3/chorestar/actions/workflows/docker-publish.yml/badge.svg?branch=dev"></a>
    <a href="https://github.com/notfixingit3/chorestar/tags"><img alt="Latest tag" src="https://img.shields.io/github/v/tag/notfixingit3/chorestar?label=release&sort=semver"></a>
    <a href="https://github.com/notfixingit3/chorestar/pkgs/container/chorestar"><img alt="GHCR image" src="https://img.shields.io/badge/GHCR-container-4f7cff"></a>
    <img alt="Node 24" src="https://img.shields.io/badge/Node.js-24-3fa675">
  </p>
</div>

![ChoreStar running at 1920 by 1080 on an Echo Show layout](docs/images/chorestar-echo-show.png)

ChoreStar turns a shared screen into an actual household operating surface. Everyone can see what is due, check off their work, follow what is coming up, and understand the day's progress without opening another app or navigating a generic productivity dashboard.

It is intentionally self-hosted, touch-friendly, dependency-light, and usable on a private network without relying on public font, icon, or animation CDNs.

## What It Does

| Household workflow | ChoreStar behavior |
| --- | --- |
| **Daily lineup** | Gives each family member a clear lane with large touch targets and visible progress. |
| **Routines and one-offs** | Supports daily, weekly, selected-day, and dated one-time chores with safe carryover. |
| **Parent approvals** | Can hold selected chores and rewards for review before points are added or spent. |
| **Points and rewards** | Awards points for completed work and lets kids request household-defined rewards. |
| **Up next** | Combines approval requests, notes, one-off chores, routine pauses, and optional schedule entries. |
| **Household continuity** | Posts time-limited notes and pauses routines for a member or the whole household. |
| **Activity history** | Records completed and reopened chores plus claimed rewards in a parent-facing timeline. |
| **Parent management** | Manages members, chores, household context, approvals, rewards, points, and reset actions. |
| **Shared-device safety** | Protects management actions with a server-verified PIN and stateless, cryptographically signed parent sessions. |
| **Multi-device sync** | Uses Server-Sent Events (SSE) for instant, real-time syncing and server-authoritative mutations so one device cannot silently overwrite another. |
| **Resilient display** | Bundles its font, icons, and celebration assets and includes a screen wake-lock control. |

## Built For The Room

The Echo Show layout keeps four family members visible at once on a 1920x1080 display. The interface uses solid surfaces, high-legibility type, restrained member colors, and predictable touch targets instead of glass panels or an assistant-style chat shell.

On a phone, ChoreStar switches to one member at a time with direct navigation between the daily lineup, the Up next feed, and management tools.

<p align="center">
  <img src="docs/images/chorestar-mobile.png" width="390" alt="ChoreStar mobile member view">
</p>

## How It Works

```mermaid
flowchart LR
    A[Echo Show] -->|HTTPS / LAN| C[ChoreStar Node service]
    B[Family phones] -->|HTTPS / LAN| C
    C --> D[Validated household state]
    D --> E[(Atomic state.json)]
    C --> F[Revisioned chore and reward actions]
    C --> G[Parent PIN session]
```

- The Node/Express service owns the canonical household state. Daily reset routines respect the configured process timezone (via the `TZ` environment variable, defaulting to `America/Phoenix`) and client-reported date headers.
- Updates are pushed to all screens in real time using Server-Sent Events (SSE), keeping devices synchronized instantly.
- Parent session locks are stateless and cryptographically signed using an HMAC-SHA256 secret (stored in `state.json`), surviving container restarts and updates.
- Chore completion and reward claims are validated and applied atomically by the server.
- Administrative saves carry a revision number; stale writes receive the latest state instead of overwriting it.
- Daily and selected-day chores refresh each morning. Weekly chores carry through until Monday.
- One-off chores remain visible until completed, while routine pauses suppress only recurring work.
- Selected completions and reward claims can wait for a parent decision without changing points early.
- State is persisted with a temporary-file-and-rename operation to avoid partial JSON writes.

## Run With Docker

The published image is available from GitHub Container Registry:

```bash
mkdir -p data

docker run -d \
  --name chorestar \
  --restart unless-stopped \
  -p 8282:80 \
  -v "$PWD/data:/app/data" \
  ghcr.io/notfixingit3/chorestar:0.0.1-beta.8
```

Open `http://<docker-host>:8282` and confirm the container is healthy:

```bash
curl -fsS http://127.0.0.1:8282/healthz
```

The image runs `node server.js` directly as the non-root `node` user, applies Alpine security upgrades during build, and omits runtime package managers (`npm`, `npx`, `corepack`, `yarn`). Create the bind-mounted `data` directory as the deployment user before starting the container.

## Deploy On docker1

The production [compose.yml](compose.yml) attaches ChoreStar to the external `groundzero_lan` network and publishes port `8282`.

```bash
ssh house@docker1
cd /opt/stacks/chorestar

mkdir -p data
printf 'CHORESTAR_TAG=0.0.1-beta.8\n' > .env

docker compose pull
docker compose up -d
docker compose ps
curl -fsS http://127.0.0.1:8282/healthz
```

To roll back, change `CHORESTAR_TAG` in `.env` to a previously published version, then run:

```bash
docker compose pull
docker compose up -d
```

## Local Development

Requirements: Node.js 24 or newer.

```bash
git clone https://github.com/notfixingit3/chorestar.git
cd chorestar
npm ci
PORT=8080 npm start
```

Open `http://127.0.0.1:8080`.

[CI](.github/workflows/ci.yml) runs on pull requests targeting `main` or `dev`, and on pushes to those branches. It installs from the lockfile with Node.js 24 (the same major version as the `node:24-alpine` image) and runs the test suite. There is no separate lint, typecheck, or application build script.

A [security workflow](.github/workflows/security.yml) runs Trivy CVE scans (filesystem and Docker image, CRITICAL/HIGH fixable findings) on pull requests and pushes to `main`, and weekly on Mondays.

Run the same checks locally:

```bash
npm ci
npm test
```

`npm test` covers the API, persistence, concurrency, asset-isolation, and PIN regression suite.

Build a local container image with:

```bash
docker build -t chorestar:local .
```

## Data And Security

- Runtime data lives in `data/state.json`; mount `/app/data` to persistent storage.
- Existing state files are migrated at startup; upgrading retains members, points, chores, completions, rewards, and schedule entries.
- Before the first migration write, the original `state.json` is copied to a timestamped backup. A migrated file is not rewritten on subsequent restarts unless its state changes.
- Approvals, history, pauses, and notes are added as empty collections when upgrading an older state file, and a missing parent-session signing secret is generated.
- Legacy plaintext PINs are converted to a salted scrypt hash on the next write.
- The parent PIN is never returned as part of browser state.
- Only the application shell and explicitly allowed bundled assets are publicly served.
- A strict Content Security Policy blocks third-party scripts and inline event handlers.

ChoreStar is designed for a trusted household network. Put it behind HTTPS and access controls before exposing it beyond that network.

## Release Pipeline

Pull requests get a pass/fail signal from [CI](.github/workflows/ci.yml) (`npm ci` and `npm test`) before merge. That workflow does not publish an image.

Pushes to `dev` and tags matching `v*` publish container tags through [docker-publish.yml](.github/workflows/docker-publish.yml). Pushes to `dev` also run the test suite before the image is pushed.

For example, tag `v0.0.1-beta.8` publishes:

```text
ghcr.io/notfixingit3/chorestar:0.0.1-beta.8
```

The application version is read from `package.json` and exposed by both `/healthz` and `/api/state`.

## Project Status

ChoreStar is currently in beta. The household board, recurring and one-off chores, approvals, completion history, routine pauses, notes, rewards, synchronization, Docker delivery, and parent controls are functional. Future work will focus on feedback from real shared-display use, accessibility, and carefully scoped integrations that reduce household coordination work.

See the [changelog](CHANGELOG.md) for release notes and the [revisit-later list](TODO.md) for upgrades that still need compatibility testing.
