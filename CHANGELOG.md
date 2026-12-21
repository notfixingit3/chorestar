# Changelog

All notable changes to ChoreStar are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases use prerelease semantic versions while the project is in beta.

## [Unreleased]

### Added

- Added a pinned Trivy CVE scanning workflow (`security.yml`) that scans the repository filesystem and the Docker image on pull requests and pushes to `main`, and weekly on Mondays.

### Changed

- Upgraded Express to 5.3.0. Route patterns, `req.query` reads, JSON responses, 404 fallbacks, error middleware, and SSE behavior were verified against the full test suite; no server code changes were required.
- Moved the Docker base image from `node:20-alpine` to `node:24-alpine` (Node 24 LTS) and aligned the CI workflow Node versions.
- Configured Dependabot to stop proposing non-LTS Node majors (>= 25) for the Docker base image.

### Fixed

- Hardened the Docker runtime image by upgrading Alpine OS packages (`apk upgrade --no-cache`), stripping bundled package managers (`npm`, `npx`, `corepack`, `yarn`) after `npm ci --omit=dev`, and running `node server.js` directly as `CMD`. This resolves the `busybox`/`ssl_client` (`CVE-2026-124747`) and npm-bundled `tar` HIGH CVE findings reported by Trivy.

## [0.0.1-beta.8] - 2026-12-12

### Changed

- Updated `@fontsource/atkinson-hyperlegible` to 5.3.1 and Lucide to 1.89.0 after verifying all 28 icons used by the interface and the bundled UMD asset path.
- Updated the Docker publishing actions: `actions/checkout` 7, `actions/setup-node` 7, `docker/login-action` 4, `docker/metadata-action` 6, `docker/setup-buildx-action` 4, and `docker/build-push-action` 7.
- Remediated the `body-parser`, `proxy-addr`, and `qs` audit findings with non-breaking updates inside Express 4.

### Fixed

- Existing pre-beta.7 state files now receive a persistent parent-session signing secret and missing state collections during startup migration.
- The original state file is copied to a timestamped backup before the first migration write. Migration preserves household data and is idempotent across restarts.

## [0.0.1-beta.7] - 2026-07-30

### Added

- Server-Sent Events for immediate multi-device state synchronization.
- Stateless HMAC-signed parent sessions that survive server restarts.
- Configurable timezone support through `TZ`.

### Changed

- Split the browser code into focused `js/` modules.
