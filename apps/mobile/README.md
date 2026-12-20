# TrainIQ mobile

React Native Community CLI app. Install JS dependencies from the
[root setup](../../README.md#local-development) first. The development app
calls the Web API on `http://localhost:3000`; start Web if verifying the
training overview. The app needs no environment file or credentials. See
[Web configuration](../../README.md#web-configuration) for live data.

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

From the repository root, start Metro in its own terminal on port `8081`:

```sh
pnpm --filter mobile start
```

From a second terminal at the root, run `pnpm --filter mobile ios` for the
iOS simulator. For Android:

```sh
adb devices
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3000 tcp:3000
pnpm --filter mobile android
```

Reverse forwarding lets Android reach Metro and Web using device-local
`localhost` while Web stays on loopback. If multiple devices are connected,
target one with `adb -s <serial> reverse …` and select the same device for the
app (`pnpm --filter mobile android --list-devices`). Press Ctrl+C in the
Metro terminal to stop it. Use the [workspace checks](../../README.md#checks)
for Jest, lint, formatting, and type checking.
