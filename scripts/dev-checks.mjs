import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";
import { capture } from "./dev-process.mjs";

export function workflowFor(command, args) {
  if (args.includes("--help") || args.includes("-h")) {
    return { help: command, topic: command === "doctor" ? args.find(arg => !arg.startsWith("-")) : undefined };
  }
  if (["dev", "ios", "android"].includes(command) && args.includes("--demo") && args.includes("--lan")) {
    throw new Error("Demo mode cannot be combined with --lan.");
  }
  let lan = false;
  let demo = false;
  let address;
  let target;
  let targetType;
  const remaining = [];
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--demo" && ["dev", "ios", "android"].includes(command) && !demo) {
      demo = true;
    } else if (arg === "--lan" && ["dev", "ios"].includes(command) && !lan) {
      lan = true;
      if (args[index + 1] && !args[index + 1].startsWith("-")) address = args[++index];
    } else if (["--simulator", "--device", "--avd"].includes(arg) && ["ios", "android"].includes(command) && !targetType) {
      if ((arg === "--simulator" && command !== "ios") || (arg === "--avd" && command !== "android")) {
        throw new Error(`${arg} is not supported for ${command}.`);
      }
      targetType = arg.slice(2);
      if (args[index + 1] && !args[index + 1].startsWith("-")) target = args[++index];
      else if (!(command === "ios" && arg === "--device")) throw new Error(`${arg} requires a target name or ID.`);
    } else {
      remaining.push(arg);
    }
  }
  if (lan || targetType || demo) {
    if (remaining.length || (command === "ios" && lan && targetType !== "device")
      || (command === "ios" && targetType === "device" && !lan)) {
      throw new Error("For physical iPhone use `pnpm ios --device [name-or-id] --lan [local-ipv4]`.");
    }
    return { workflow: command, doctor: false, setup: false, lan, ...(demo ? { demo } : {}), address, target, targetType };
  }
  if (command === "doctor" && args.length <= 1 && ["dev", "web", "ios", "android"].includes(args[0] ?? "dev")) {
    return { workflow: args[0] ?? "dev", doctor: true, setup: false };
  }
  if (command === "setup" && (args.length === 0 || (args.length === 1 && args[0] === "--web"))) {
    return { workflow: args.length ? "web" : "dev", doctor: false, setup: true };
  }
  if (["dev", "web", "ios", "android"].includes(command) && args.length === 0) {
    return { workflow: command, doctor: false, setup: false };
  }
  throw new Error("Use `pnpm dev`, `pnpm dev:web`, `pnpm run setup [--web]`, `pnpm run doctor [dev|web|ios|android]`, `pnpm ios`, or `pnpm android`.");
}

export function supportedNode(version) {
  const [major, minor] = version.split(".").map(Number);
  return (major === 22 && minor >= 22) || (major === 24 && minor >= 3) || major >= 26;
}

export function localOptions(root) {
  const file = path.join(root, ".env.trainiq.local");
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
}

export function checkNode() {
  if (process.platform === "win32") {
    throw new Error("The launcher uses POSIX process groups. Use macOS or Linux, or follow the manual service commands in README.md.");
  }
  if (!supportedNode(process.versions.node)) {
    throw new Error("Use Node.js 22.22+, 24.3+, or 26+ (within the supported release lines).");
  }
}

export function checkPnpm(root, pnpm) {
  const agent = process.env.npm_config_user_agent;
  if (agent && !agent.startsWith("pnpm/")) {
    throw new Error("Unsupported package manager invocation. Use `pnpm run doctor` (and pnpm for other launcher commands).");
  }
  const required = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).packageManager.split("@")[1];
  const version = capture(pnpm.command, [...pnpm.args, "--version"], { cwd: root });
  if (version.status !== 0 || version.stdout.trim() !== required) {
    throw new Error(`Use pnpm ${required} (the version pinned in package.json), then retry.`);
  }
  return required;
}

export function checkJsDependencies(root, workflow) {
  const app = ["ios", "android"].includes(workflow) ? "mobile" : "web";
  const require = createRequire(path.join(root, "apps", app, "package.json"));
  try {
    require.resolve(app === "mobile" ? "react-native/package.json" : "vite");
  } catch {
    throw new Error(`${app} JavaScript dependencies are missing. Run \`pnpm install --frozen-lockfile\` from the repository root.`);
  }
}

export function checkJavaScript(root, { workflow, setup }, pnpm) {
  checkNode();
  checkPnpm(root, pnpm);
  if (setup) return;
  checkJsDependencies(root, workflow);
}

export function resolveRuby(root) {
  const cwd = path.join(root, "apps/training-engine");
  const required = readFileSync(path.join(cwd, ".ruby-version"), "utf8").trim();
  const candidates = [{ command: "env", args: [] }, { command: "rbenv", args: ["exec"] }];
  const ruby = candidates.find(({ command, args }) => {
    const result = capture(command, [...args, "ruby", "-e", "print RUBY_VERSION"], { cwd });
    return result.status === 0 && result.stdout === required;
  });
  if (!ruby) throw new Error(`Training Engine needs Ruby ${required}. Install/select it using the Training Engine Ruby guide.`);
  return ruby;
}

export function doctorRuby(root, resolve = resolveRuby) {
  return {
    value: resolve(root),
    message: readFileSync(path.join(root, "apps/training-engine/.ruby-version"), "utf8").trim(),
  };
}

export function checkBundler(root, ruby) {
  const cwd = path.join(root, "apps/training-engine");
  const env = { ...process.env, BUNDLE_FROZEN: "true" };
  delete env.BUNDLE_GEMFILE;
  const bundler = ["bundle", "--version"];
  const lockfile = readFileSync(path.join(cwd, "Gemfile.lock"), "utf8");
  const requiredBundler = lockfile.match(/^BUNDLED WITH\n\s+(\S+)/m)[1];
  const version = capture(ruby.command, [...ruby.args, ...bundler], { cwd, env });
  if (version.status !== 0 || version.stdout.trim().replace(/^Bundler version /, "") !== requiredBundler) {
    throw new Error(`Training Engine needs Bundler ${requiredBundler}. With its Ruby selected, run \`gem install bundler -v ${requiredBundler}\`.`);
  }
  return requiredBundler;
}

export function checkRubyGems(root, ruby) {
  const cwd = path.join(root, "apps/training-engine");
  const env = { ...process.env, BUNDLE_FROZEN: "true" };
  delete env.BUNDLE_GEMFILE;
  if (capture(ruby.command, [...ruby.args, "bundle", "check"], { cwd, env }).status !== 0) {
    throw new Error("Training Engine gems are missing. Run `pnpm run setup`.");
  }
}

export function checkRuby(root, setup) {
  const ruby = resolveRuby(root);
  checkBundler(root, ruby);
  if (!setup) checkRubyGems(root, ruby);
  return ruby;
}

export async function webOptions(root, full) {
  const cwd = path.join(root, "apps/web");
  const require = createRequire(path.join(cwd, "package.json"));
  const { loadEnv } = await import(pathToFileURL(require.resolve("vite")).href);
  const config = loadEnv("development", cwd, ["TRAINING_ENGINE_", "INTERVALS_API_KEY"]);
  if (full) {
    const base = config.TRAINING_ENGINE_BASE_URL;
    if (!/^http:\/\/(?:localhost|127\.0\.0\.1):3001\/?$/.test(base ?? "")) {
      throw new Error("The managed stack uses TRAINING_ENGINE_BASE_URL=http://127.0.0.1:3001. Set it in apps/web/.env.local or use the independent service commands for a different URL.");
    }
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(config.TRAINING_ENGINE_ATHLETE_ID ?? "")) {
      throw new Error("Set TRAINING_ENGINE_ATHLETE_ID to a synthetic UUID in apps/web/.env.local (see apps/web/.env.example).");
    }
  }
  return config;
}

export function checkXcode() {
  const result = capture("xcodebuild", ["-version"]);
  if (process.platform !== "darwin" || result.status !== 0) {
    throw new Error("iOS requires Xcode on macOS. Install/select Xcode and follow apps/mobile/README.md.");
  }
  return result.stdout.trim().split("\n")[0];
}

export function checkPods(root) {
  const cwd = path.join(root, "apps/mobile");
  const pods = path.join(cwd, "ios/Pods/Manifest.lock");
  if (!existsSync(pods) || !readFileSync(pods).equals(readFileSync(path.join(cwd, "ios/Podfile.lock")))) {
    throw new Error("iOS Pods are missing or stale. Run `bundle exec pod install` from apps/mobile/ios with the Mobile bundle.");
  }
}

export function androidOptions(root, local) {
  const cwd = path.join(root, "apps/mobile");
  const androidHome = local.ANDROID_HOME ?? process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
    ?? path.join(os.homedir(), process.platform === "darwin" ? "Library/Android/sdk" : "Android/Sdk");
  const detectedJava = process.platform === "darwin" ? capture("/usr/libexec/java_home", ["-F", "-v", "17"]) : undefined;
  const javaHome = local.JAVA_HOME ?? process.env.JAVA_HOME ?? (detectedJava?.status === 0 ? detectedJava.stdout.trim() : undefined);
  const adb = path.join(androidHome, "platform-tools/adb");
  const env = {
    ...process.env,
    ANDROID_HOME: androidHome,
    ANDROID_SDK_ROOT: androidHome,
    PATH: `${path.dirname(adb)}${path.delimiter}${process.env.PATH}`,
  };
  if (javaHome) env.JAVA_HOME = javaHome;
  return { cwd, env, adb, androidSerial: local.ANDROID_SERIAL ?? process.env.ANDROID_SERIAL };
}

export function checkAndroidJava(mobile) {
  const java = capture(mobile.env.JAVA_HOME ? path.join(mobile.env.JAVA_HOME, "bin/java") : "java", ["-version"]);
  if (java.status !== 0 || !/version "17(?:[."-])/.test(`${java.stdout}\n${java.stderr}`)) {
    throw new Error("Android requires JDK 17. Set JAVA_HOME in .env.trainiq.local or follow the Android setup guide.");
  }
  return `${java.stdout}\n${java.stderr}`.match(/version "([^"]+)"/)[1];
}

export function checkAndroidSdk(mobile) {
  const { cwd, adb } = mobile;
  const androidHome = mobile.env.ANDROID_HOME;
  const gradle = readFileSync(path.join(cwd, "android/build.gradle"), "utf8");
  const platform = gradle.match(/compileSdkVersion = (\d+)/)[1];
  const buildTools = gradle.match(/buildToolsVersion = "([^"]+)"/)[1];
  const ndk = gradle.match(/ndkVersion = "([^"]+)"/)[1];
  const required = [
    [[adb], "platform-tools (adb)"],
    [[`platforms/android-${platform}/android.jar`, `platforms/android-${platform}.0/android.jar`]
      .map(file => path.join(androidHome, file)), `SDK Platform ${platform}`],
    [[path.join(androidHome, `build-tools/${buildTools}/source.properties`)], `Build Tools ${buildTools}`],
    [[path.join(androidHome, `ndk/${ndk}/source.properties`)], `NDK ${ndk}`],
  ];
  const missing = required.filter(([files]) => !files.some(existsSync)).map(([, name]) => name);
  if (missing.length) {
    throw new Error(`Android SDK is missing ${missing.join(", ")}. Set ANDROID_HOME in .env.trainiq.local or install the listed packages using the Android setup guide.`);
  }
  return `Platform ${platform}, Build Tools ${buildTools}, NDK ${ndk}`;
}

export function checkAdb(mobile) {
  if (!existsSync(mobile.adb)) throw new Error("Android platform-tools (adb) are missing. Install them using the Android setup guide.");
}

export function checkMobile(root, workflow, local) {
  if (workflow === "ios") {
    checkXcode();
    checkPods(root);
    return { cwd: path.join(root, "apps/mobile"), env: process.env };
  }
  const mobile = androidOptions(root, local);
  checkAndroidJava(mobile);
  checkAndroidSdk(mobile);
  return mobile;
}
