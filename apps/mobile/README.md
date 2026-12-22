# TrainIQ mobile

React Native Community CLI app. Install JS dependencies from the
[first-time setup](../../docs/development.md#first-time-setup) first. The development app
calls the Web API on the same host as Metro, port 3000. The app needs no
environment file or credentials. See
[Web configuration](../../docs/development.md#web-configuration) for live data.
My Profile's training targets also require the local Training Engine and
PostgreSQL. The Mobile API and Rails remain restricted to trusted local
development and use the synthetic athlete configured on Web.

## iOS

Install Xcode with the command-line tools and an iOS simulator. Use Mobile's
own Ruby/Bundler setup, with Bundler `2.3.8` from `Gemfile.lock` and the pinned
CocoaPods bundle. From the repository root:

```sh
cd apps/mobile
bundle install
cd ios
bundle exec pod install
```

Xcode finds Node using the tracked `ios/.xcode.env`. If necessary, override
`NODE_BINARY` in the ignored `ios/.xcode.env.local`. Leave `USE_FRAMEWORKS`
unset for the standard Pod install.

## Android

Install a JDK 17 distribution for your Mac's architecture, such as
[Eclipse Temurin](https://adoptium.net/temurin/releases/?version=17), and
install the Android SDK using Android Studio or Google's
[command-line tools](https://developer.android.com/tools). On macOS, set
`JAVA_HOME` to the JDK home; for a JDK registered with macOS, use
`export JAVA_HOME="$(/usr/libexec/java_home -v 17)"`. Set `ANDROID_HOME` to the SDK
directory. Install Platform 37, Build Tools `37.0.0`, NDK `28.2.13676358`, and
Platform Tools (`adb`). Gradle may also install CMake and additional build tools
needed by native dependencies. For an emulator on Apple Silicon, install the
Android Emulator and a Google APIs ARM 64 system image, then create an Android
virtual device. Add `$ANDROID_HOME/platform-tools` and `$ANDROID_HOME/emulator`
to `PATH`. Start an emulator or connect an Android device with USB debugging
enabled.

For an existing virtual device, `emulator -list-avds` lists its name and
`emulator -avd <name>` starts it. Alternatively, use Android Studio's Device
Manager. Check that `adb devices` lists the intended emulator before forwarding
ports.

If JDK 17 is not registered with macOS `java_home`, set `JAVA_HOME` to the
JDK's home directory in each terminal before running the Android commands.
No SDK path needs to be stored in the repository.

## Run

For synthetic overview data, start `pnpm dev --demo`, then run
`pnpm ios --demo` or `pnpm android --demo` in another terminal. Platform
prerequisites and local Training Philosophy persistence are unchanged. Demo
does not support the physical iPhone LAN workflow; stop Web before switching
between demo and normal mode. Doctor checks expect normal mode.

Start `pnpm dev` from the repository root, then run `pnpm ios` or `pnpm android`
in a second terminal. A unique available virtual device can be started
automatically; use `pnpm ios --simulator <name-or-id>`,
`pnpm android --device <serial>`, or `pnpm android --avd <name>` when
selection is ambiguous. Set `ANDROID_SERIAL` in the root's ignored
`.env.trainiq.local` if more than one target is connected; the same file can
hold literal `JAVA_HOME` or `ANDROID_HOME` paths. The launcher checks the
selected platform's prerequisites, starts or reuses Metro, and keeps it
available until Ctrl+C. It does not change signing or stop an emulator.
`pnpm run doctor android` checks for an authorized target without setting up
ADB forwarding. `pnpm ios` uses an available iOS simulator, preferring a
booted one. Both launch commands use Metro on port 8081.

For the [manual workflow](../../docs/development.md#manual-service-commands), Android
reverse forwarding lets the device reach Metro and Web via
`localhost` while the servers stay on loopback. If multiple devices are
connected, use `adb devices` to find the serial, run both forwarding commands as
`adb -s <serial> reverse …`, and select that same device with
`pnpm --filter mobile android --no-packager --list-devices`.

### Physical iPhone on a trusted network

The iPhone and Mac must be on the same trusted private Wi-Fi network without
client isolation. Web's Mobile API has **no authentication**: anyone who can
reach it can read and change the synthetic athlete's targets, and can see
dashboard data configured on Web. Metro also exposes development code and
debugging interfaces over HTTP to reachable peers.
Use synthetic data, do not configure a real Intervals.icu account for this
session, and do not use public, shared, or untrusted networks. Do not forward
these ports through a router or firewall, or use a tunnel. Stop Web and Metro
when finished.

The root launcher supports `pnpm dev --lan [local-ipv4]` and, in another
terminal, `pnpm ios --device [name-or-id] --lan [local-ipv4]`. Supply the same
private address to both when it cannot be selected unambiguously. LAN mode
exposes only the Mobile API routes on Web, disables Web HMR and the Intervals.icu
key for the session, and keeps Rails and PostgreSQL on loopback. Use React
Native's **Configure Bundler** setting if the device guesses a different Metro
address. The manual commands below remain available.

Physical iPhone builds also require a trusted, connected device and working
development signing in Xcode, including an appropriate Apple account, team,
and provisioning profile. Configure these locally in Xcode; the launcher does
not configure or change signing. Do not commit local signing settings.

### Metro troubleshooting

Metro readiness confirms the server responds, not that the device received
the JavaScript bundle. Inspect the Metro log path printed at startup if a
device stalls. A Watchman `MustScanSubDirs` or `UserDropped` warning may
indicate a recrawl; inspect Watchman's own troubleshooting guidance before
resetting watches. TrainIQ never resets Watchman watches or caches automatically.

An intermittent Android first launch has been observed to fail to load the
bundle. The root cause is not confirmed. If it recurs, collect Metro request and
bundling logs from the startup log path and Android application logs (for
example, `adb -s <serial> logcat`) before reopening the app. Review logs for
sensitive information before sharing. The current workaround is to manually
close and reopen the application.

### Manual physical iPhone setup

Start PostgreSQL and Rails as in [manual service commands](../../docs/development.md#manual-service-commands);
both remain bound to loopback. Stop any existing Web and Metro processes first.
The following commands assume Wi-Fi is `en0`. From the repository root, in
separate terminals, start Web and Metro on the Mac's Wi-Fi address only:

```sh
IP="$(ipconfig getifaddr en0)"
test -n "$IP" && TRAINIQ_DEV_LAN=1 INTERVALS_API_KEY= pnpm --filter web dev --host "$IP"
```

```sh
IP="$(ipconfig getifaddr en0)"
test -n "$IP" && pnpm --filter mobile start --host "$IP" --port 8081
```

If `en0` is not Wi-Fi, find its interface in macOS Network settings and replace
`en0` in both commands. Allow incoming connections for these development
processes in the macOS firewall if prompted, only on a trusted network. Do not
disable the firewall.

Connect the iPhone to the same Wi-Fi, open
`apps/mobile/ios/TrainIQMobile.xcworkspace` in Xcode, select the connected iPhone,
and run the Debug app. Allow TrainIQ local network access when prompted; if
previously denied, enable it in iOS Settings → Privacy & Security → Local Network.
React Native normally embeds the Mac's address in the Debug build for Metro.
If Metro cannot be reached, check address selection and the device's React
Native development server setting, rebuild if the address changed, and check
Wi-Fi isolation and firewall rules. Metro (port 8081) loads JavaScript; Web
(port 3000) supplies API data. Loading the app does not prove API access.
The app uses the Metro host for both API calls, so Metro must use the same Mac
address as Web. No address or signing information needs to be committed.

For the usual simulator and Android USB workflows, stop these LAN-bound
processes and restart Web and Metro on loopback using
[daily startup](../../docs/development.md#daily-startup). Android emulator setups without
USB reverse can use the emulator host `10.0.2.2` for Metro and the API; the
existing `adb reverse` workflow continues to use `localhost`.

The development API host comes from React Native's `SourceCode` TurboModule
bundle URL, with localhost on iOS and `10.0.2.2` on Android as fallbacks if
the module or URL is unavailable. This relies on React Native's SourceCode
module and may need revisiting on upgrades; it assumes Metro and Web are on
the same host.

For a future release, set `PRODUCTION_API_URL` in `apiUrl.ts` to the deployed
HTTPS API origin (no path, query, or credentials) before building. This is a
source-code constant, not per-environment build configuration. An unset or
invalid origin throws during app startup, rather than falling back to a
development server; it does not make the build fail. The URL is embedded in
the app and is not a secret. Production authentication and a deployment-specific
configuration mechanism remain future work. Android's current release build uses
the debug signing configuration and must be configured for real release signing.
The Training Engine's philosophy routes are currently available only in
development and test, so a production endpoint alone is not sufficient.

See [daily shutdown](../../docs/development.md#daily-shutdown) and the
[workspace checks](../../docs/development.md#verification) for Jest, lint, formatting,
and type checking.

## Training Philosophy haptics

`NativeHaptics` is an app-local Turbo Native Module for React Native 0.89.
`TrainingPhilosophyForm.tsx` calls its only method, `notifySuccess()`, after the
save returns `saved` and while My Profile is still focused. The form owns the
save outcome; haptics are optional and do not change the outcome or the
accessibility announcement.

### From TypeScript to native code

- **Handwritten contract:** [`specs/NativeHaptics.ts`](specs/NativeHaptics.ts)
  defines a no-argument, `void` method and looks up `NativeHaptics` with
  `TurboModuleRegistry.get`, which returns `null` if it is unavailable.
  `package.json` tells Codegen where to find the spec and how to register it on iOS.
- **iOS:** The generated `RCTModuleProviders.mm` maps `NativeHaptics` to
  `RCTNativeHaptics`, and the existing `RCTAppDependencyProvider` in the app
  scene delegate provides that mapping to React Native. The handwritten adapter
  `ios/TrainIQMobile/RCTNativeHaptics.mm` implements the generated
  `NativeHapticsSpec` protocol and returns the generated `NativeHapticsSpecJSI`
  binding. The binding invokes the adapter, which calls handwritten
  `NativeHaptics.swift` through Xcode’s generated `TrainIQMobile-Swift.h`.
  Swift requests UIKit’s `.success` feedback on the main queue while the app
  is active and its root view is attached. It reuses the generator attached to
  that view. UIKit decides whether to play the feedback.
- **Android:** `MainApplication.kt` adds the handwritten `NativeHapticsPackage.kt`
  to the app’s package list. That package exposes `NativeHapticsModule.kt` as a
  TurboModule. The generated JNI binding invokes the Kotlin implementation
  through the generated Java base class, `NativeHapticsSpec`. Kotlin requests
  `View.performHapticFeedback(CONFIRM)` on the UI thread for a visible, focused
  window on API 30 or later. API 24–29 is silent. The platform honors the user’s
  touch-feedback preferences; there is no extra permission or vibration fallback.

### Regenerate and verify

- **iOS:** From `apps/mobile/ios`, run `bundle exec pod install` after spec or
  registration changes, then rebuild `TrainIQMobile.xcworkspace`. Inspect
  `build/generated/ios/ReactCodegen/TrainIQHapticsSpec/` for the protocol and
  Objective-C++/JSI implementation and `RCTModuleProviders.mm` in the parent
  directory for the registration.
- **Android:** With the [Android tooling](#android) set up, run
  `./gradlew :app:generateCodegenArtifactsFromSchema :app:assembleDebug` from
  `apps/mobile/android`. The Java and JNI bindings are under
  `app/build/generated/source/codegen/`.
- Edit the handwritten spec and implementations. Codegen output and Xcode’s
  generated Swift header are build artifacts and should never be edited or committed.

From the repository root, run the save-flow tests with
`pnpm --filter mobile run test --runInBand __tests__/TrainingPhilosophyForm.test.tsx`.
They mock the native boundary and check that feedback is requested once after
confirmation, never on validation or request failure or after switching tabs,
and that missing or failing haptics do not affect a successful save.

On the iOS simulator, run the Debug app with the local services and synthetic
athlete. Set breakpoints at `-[RCTNativeHaptics notifySuccess]` and the UIKit
feedback call in `NativeHaptics.swift`. In **My Profile**, tap **Save targets**
with valid values. The adapter breakpoint and its generated caller confirm
registration and invocation; the Swift breakpoint confirms the request reached
the main queue. On an Android emulator, use a breakpoint in
`NativeHapticsModule.notifySuccess` to check invocation and the API-level guard.
A successful save alone does not prove the optional module was called.

Simulators and emulators cannot verify how feedback feels. Use a physical
iPhone and an Android API 30+ device to confirm one subtle effect after a
successful save, no effect on failure, and silence when system haptics are
disabled. Android can use the [USB forwarding setup](#run). For iPhone, use
the [trusted-network setup](#physical-iphone-on-a-trusted-network). Use synthetic
data for both.
