<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/design/brand/wordmark.svg">
    <img src="docs/design/brand/wordmark-light.svg" alt="TrainIQ" width="240">
  </picture>
</p>

<h1 align="center">Train smarter. Keep it simple.</h1>

<p align="center">
  A cross-platform training companion for multi-sport athletes, built around consistency, flexibility, and athlete-controlled planning.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-work%20in%20progress-3939E8" alt="Work in progress">
  <a href="https://github.com/GGrassiant/trainIQ/actions/workflows/ci.yml"><img src="https://github.com/GGrassiant/trainIQ/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-3939E8" alt="React">
  <img src="https://img.shields.io/badge/React%20Native-3939E8" alt="React Native">
  <img src="https://img.shields.io/badge/TypeScript-3939E8" alt="TypeScript">
  <img src="https://img.shields.io/badge/Rails-3939E8" alt="Rails">
  <img src="https://img.shields.io/badge/PostgreSQL-3939E8" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Docker-3939E8" alt="Docker">
</p>

<p align="center"><strong>Human-led engineering. AI-assisted development.</strong></p>

## See TrainIQ

<p align="center">
  <img src="docs/screenshots/web-dashboard.png" alt="TrainIQ Web dashboard" width="800">
</p>

<table align="center">
  <tr>
    <th align="center">iOS</th>
    <th align="center">Android</th>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/ios-dashboard.png" alt="TrainIQ iOS dashboard" width="250"></td>
    <td valign="top"><img src="docs/screenshots/android-dashboard.png" alt="TrainIQ Android dashboard" width="250"></td>
  </tr>
</table>

<p align="center"><a href="docs/screenshots/README.md">Explore the screenshot gallery →</a></p>

## What's working

- **Training overview:** Web, iOS, and Android show a read-only overview of training data. The server reads from Intervals.icu when configured; the local demo uses synthetic overview data instead.
- **Training Philosophy:** Edit weekly active-day, cardio-session, and strength-session targets in Web Settings or Mobile My Profile. The Rails Training Engine persists them in PostgreSQL.
- **Personalization:** English, French, and Spanish translations and light and dark themes across Web and Mobile.
- **Native Mobile:** Device language detection and local language preference, plus optional native success haptics after saving targets.

Weekly planning, routines, and recommendations are not implemented yet. See the [roadmap](#roadmap) for the direction beyond today's features.

## Development status

**Work in progress: for local development and evaluation, not public deployment.** Services bind to loopback by default; a [trusted LAN workflow](apps/mobile/README.md#physical-iphone-on-a-trusted-network) supports physical iPhone development. Demo mode is local-only and cannot be combined with LAN mode.

Demo mode needs no Intervals.icu API key and supplies synthetic training overview data. Training Philosophy still uses real local PostgreSQL persistence, identified by a server-side synthetic athlete UUID. A record is created only on the first valid save.

There is no authentication, athlete account management, or athlete-level authorization: the UUID is not access control, and anyone who can reach the APIs can access or change shared data. Authentication, authorization, secure integrations, and production infrastructure are required before public deployment. See the [development guide](docs/development.md) for security guidance.

## Quick start

On macOS or Linux, install the system prerequisites first: Node.js 22 (22.22+), 24 (24.3+), or 26+, pnpm 10.34.6, Ruby 4.0.10 and Bundler 4.0.20, and Docker Engine with Compose (or Docker Desktop). Mobile also requires [iOS](apps/mobile/README.md#ios) or [Android](apps/mobile/README.md#android) tooling. The setup command does not install system tools.

1. Configure PostgreSQL credentials, the application role, and the host password file using the [database setup](apps/training-engine/README.md#postgresql). Start Docker and PostgreSQL as described there.
2. From the repository root, install dependencies, create the local Web configuration if absent, and prepare the development and test databases:

   ```bash
   pnpm run setup
   ```

3. Start the local demo:

   ```bash
   pnpm dev --demo
   ```

   Open `http://127.0.0.1:3000` for Web. No Intervals.icu API key or TrainIQ user account is required.
4. After the platform-specific [Mobile setup](apps/mobile/README.md), keep the demo stack running and launch either platform from another terminal:

   ```bash
   pnpm ios --demo
   # or
   pnpm android --demo
   ```

See the [development guide](docs/development.md) for live data, prerequisites, troubleshooting, device workflows, service management, and verification. It also explains the separately installed Betterleaks scanner required by the configured commit hook.

## Architecture

```mermaid
flowchart LR
    Web["React Web app"] --> Server["TanStack Start Web server / API"]
    iOS["React Native iOS app"] -->|"JSON API"| Server
    Android["React Native Android app"] -->|"JSON API"| Server
    Server -->|"Server-side reads"| Intervals["Intervals.icu"]
    Server -->|"REST JSON · development and test"| Rails["Rails Training Engine"]
    Rails --> PostgreSQL[("PostgreSQL")]
    Shared["Shared packages: design tokens, translations, training philosophy"] -.-> Web
    Shared -.-> iOS
    Shared -.-> Android
    Shared -.-> Server
```

| Layer | Technology |
| --- | --- |
| Web and API | React, TypeScript, TanStack Start and Router, Vite, Nitro, Mantine |
| Mobile | React Native, TypeScript, TanStack Query, React Native Paper |
| Training Engine | Ruby on Rails, Sorbet, Tapioca |
| Data and local infrastructure | PostgreSQL, Docker Compose |
| Shared workspace | pnpm monorepo, design tokens, translations, training-philosophy package |

Mobile calls the Web API, never Rails or PostgreSQL directly. The Training Engine owns domain persistence.

The interface follows [Electric Endurance](docs/design/brand/README.md): electric blue-violet, lime, and magenta supported by [shared tokens](packages/design-tokens/src/index.ts). Web maps generated CSS variables into its [Mantine theme](apps/web/src/theme.ts); Mobile uses numeric tokens in its [theme](apps/mobile/theme.ts). Typography and responsive layout remain app-specific. The [Web](docs/design/web-concept.png) and [Mobile](docs/design/mobile-concept.png) design concepts are references, not screenshots of implemented functionality.

## Engineering practices

- Automated tests cover Web, Mobile, Rails, and developer tooling; [GitHub Actions CI](.github/workflows/ci.yml) runs tests and checks, without native iOS or Android builds.
- Rails owns the [OpenAPI contract](apps/training-engine/openapi.yaml); generated TypeScript types and Zod runtime validation protect the Web integration boundary.
- Domain validation and PostgreSQL constraints enforce training-target invariants. Shared packages provide design tokens, translations, and training-philosophy definitions.
- React Native's New Architecture supports an app-local, Codegen-backed haptics TurboModule on iOS and Android.
- Type checking, linting, formatting checks, Betterleaks secret scanning, and Dependabot support ongoing maintenance. The [development launcher](docs/development.md#daily-startup) manages service startup, diagnostics, and shutdown.

## Roadmap

**Structure over rigidity. Consistency over optimization.**

TrainIQ's vision centers the calendar and leaves decisions with the athlete:

- **Philosophy:** Long-term goals and training principles.
- **Routine:** A flexible reference training week.
- **Adaptation:** Daily adjustments for availability, recovery, motivation, weather, and recent training.

Today, the implemented slice is the training overview and editable weekly targets described above. **V1** aims for manual, athlete-controlled training planning; **V2** explores adaptive training recommendations. Authentication, account management, secure integrations, and production deployment are future work. These are directions, not release commitments; see the [detailed roadmap](ROADMAP.md) for open scope and architecture.

## Development approach

**Human-led engineering. AI-assisted development.** AI coding agents assist with implementation, testing, documentation, debugging, and code review. The human developer owns the product vision, priorities, architecture, trade-offs, manual validation, security considerations, final code approval, and Git history and merge decisions. See [AI-assisted development](docs/ai-assisted-development.md).

[Development guide](docs/development.md) · [Mobile guide](apps/mobile/README.md) · [Training Engine guide](apps/training-engine/README.md) · [Engineering guidelines](AGENTS.md) · [Original vision archive](docs/archive/original-vision.md)
