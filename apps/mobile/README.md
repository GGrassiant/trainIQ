# TrainIQ mobile

React Native Community CLI app. Install JS dependencies from the
[first-time setup](../../README.md#first-time-setup) first. The development app
calls the Web API on `http://localhost:3000`; start Web if verifying the
training overview. The app needs no environment file or credentials. See
[Web configuration](../../README.md#web-configuration) for live data.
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

Install Android Studio and JDK 17. Set `JAVA_HOME` if needed, and `ANDROID_HOME`
to the SDK directory. In the SDK Manager, install Platform 37, Build Tools
`37.0.0`, NDK `27.1.12297006`, and Platform Tools (`adb`). Add
`$ANDROID_HOME/platform-tools` to `PATH`. Start an emulator or connect an
Android device with USB debugging enabled.

## Run

Follow [daily startup](../../README.md#daily-startup) for Metro and the native
app. Android reverse forwarding lets the device reach Metro and Web via
`localhost` while the servers stay on loopback. If multiple devices are
connected, use `adb devices` to find the serial, run both forwarding commands as
`adb -s <serial> reverse …`, and select that same device with
`pnpm --filter mobile android --no-packager --list-devices`.

See [daily shutdown](../../README.md#daily-shutdown) and the
[workspace checks](../../README.md#verification) for Jest, lint, formatting,
and type checking.

## Training Philosophy haptics

`NativeHaptics` is an app-local Turbo Native Module for React Native 0.87.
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
  delegate provides that mapping to React Native. The handwritten adapter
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
`pnpm --filter mobile test --runInBand __tests__/TrainingPhilosophyForm.test.tsx`.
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
disabled. Android can use the [USB forwarding setup](#run). A physical iPhone
needs a private, device-reachable debug API endpoint because its `localhost`
points to the phone. Use synthetic data for both.
