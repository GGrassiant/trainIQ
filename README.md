<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/design/brand/wordmark.svg">
    <img src="docs/design/brand/wordmark-light.svg" alt="TrainIQ" width="240">
  </picture>
</p>

<h1 align="center">Train smarter. Keep it simple.</h1>

<p align="center">
  A cross-platform training companion for multi-sport athletes, built with React, React Native, and Ruby on Rails.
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

## Screenshots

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

<p align="center"><a href="docs/screenshots/README.md">All screenshots</a></p>

## What's working

- **Training overview:** a read-only dashboard on Web, iOS, and Android, using Intervals.icu data or synthetic demo data.
- **Training Philosophy:** weekly targets for active days, cardio sessions, and strength sessions. They can be edited on Web and Mobile and are stored in PostgreSQL.
- **Languages and themes:** English, French, and Spanish, with light and dark themes.
- **Native haptics:** optional feedback on iOS and Android after saving targets.

Weekly planning, routines, and recommendations are not implemented yet.

## Limitations

TrainIQ is for local development and evaluation only. It has no authentication, user accounts, or authorization. All visitors share one synthetic athlete ID, and anyone who can reach the APIs can read or change its data.

Services listen on loopback by default. A separate [LAN mode](apps/mobile/README.md#physical-iphone-on-a-trusted-network) supports testing on a physical iPhone over a trusted network. Do not expose the app publicly, and keep real athlete data local.

## Quick start

You need macOS or Linux with:

- Node.js 22 (22.22+), 24 (24.3+), or 26+, and pnpm 10.34.6
- Ruby 4.0.10 and Bundler 4.0.20
- Docker with Compose
- For Mobile, the [iOS](apps/mobile/README.md#ios) or [Android](apps/mobile/README.md#android) tooling

1. Start PostgreSQL and create its role and password file by following the [database setup](apps/training-engine/README.md#postgresql).
2. From the repository root, install project dependencies and prepare the databases:

   ```bash
   pnpm run setup
   ```

3. Start the demo, then open `http://127.0.0.1:3000`:

   ```bash
   pnpm dev --demo
   ```

4. Optionally, complete the [Mobile setup](apps/mobile/README.md) and launch an app from another terminal while the demo is running:

   ```bash
   pnpm ios --demo
   # or
   pnpm android --demo
   ```

The demo needs no Intervals.icu API key or account. Only the training overview is synthetic: Training Philosophy changes are saved to your local database. Demo mode cannot be combined with LAN mode.

See the [development guide](docs/development.md) for live data and troubleshooting.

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
| Mobile | React Native, TypeScript, React Navigation, TanStack Query, React Native Paper |
| Training Engine | Ruby on Rails, Sorbet, Tapioca |
| Data and local infrastructure | PostgreSQL, Docker Compose |
| Shared workspace | pnpm monorepo, design tokens, translations, training-philosophy package |

Mobile calls the Web API, never Rails or PostgreSQL directly. Rails owns the training data and its database.

Web and Mobile share [design tokens](packages/design-tokens/src/index.ts); see the [brand guide](docs/design/brand/README.md) for colors, typography, and logos. The [Web](docs/design/web-concept.png) and [Mobile](docs/design/mobile-concept.png) concept images are design references and include features that are not built.

## Engineering practices

- **Testing and CI:** automated tests cover Web, Mobile, Rails, and the development scripts. [GitHub Actions](.github/workflows/ci.yml) runs them with linting and type checks, but does not build the native apps.
- **API contract:** Rails tests check responses against an [OpenAPI document](apps/training-engine/openapi.yaml). Web generates TypeScript types from it and validates responses with Zod.
- **Data integrity:** Rails validations and PostgreSQL constraints both enforce the limits on training targets.
- **Native code:** haptics use a custom TurboModule written in Swift, Objective-C++, and Kotlin, with bindings generated by React Native Codegen.
- **Maintenance:** Betterleaks scans for secrets, and Dependabot proposes dependency updates.

## Roadmap

V1 is manual weekly planning around a calendar. V2 adds recommendations based on factors such as recovery, availability, and weather; the athlete always decides. Authentication and deployment are also planned. See the [roadmap](ROADMAP.md) for status and scope.

## AI-assisted development

I define the requirements and architecture. AI coding agents help with implementation, tests, documentation, debugging, and review. I test the result, approve the code, and control Git history and merges. See the [workflow](docs/ai-assisted-development.md).

## Documentation

[Development](docs/development.md) · [Mobile](apps/mobile/README.md) · [Training Engine](apps/training-engine/README.md) · [Engineering guidelines](AGENTS.md) · [Original vision (archive)](docs/archive/original-vision.md)
