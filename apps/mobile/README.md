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
