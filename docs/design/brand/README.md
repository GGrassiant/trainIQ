# Brand guide

TrainIQ's visual identity is called Electric Endurance: electric blue surfaces
and controls, lime for emphasis, and a magenta accent.

## Logos

| Preview | Source | Use |
| --- | --- | --- |
| <img src="monogram.svg" alt="TrainIQ monogram" width="56"> | [`monogram.svg`](monogram.svg) | Web favicons and Mobile app icons |
| <img src="wordmark-light.svg" alt="TrainIQ wordmark for light backgrounds" width="140"> | [`wordmark-light.svg`](wordmark-light.svg) | Root README in light mode |
| White lettering, not visible on a light page | [`wordmark.svg`](wordmark.svg) | Mobile launch screens and the root README in dark mode |

The wordmarks are Space Grotesk Bold converted to outlines, so they don't need
the font. The two files differ only in lettering color. The headers inside the
apps are styled text, not these files.

## Colors and typography

| Color | Value |
| --- | --- |
| Electric blue | `#3939E8` |
| Lime | `#C5F078` |
| Magenta | `#DB4BC3` |
| White, on electric blue | `#FFFFFF` |

The [shared design tokens](../../../packages/design-tokens/src/index.ts) define
these colors, the light and dark palettes, spacing, and sizes.

Web uses Space Grotesk for headings and Inter for body text, set in
[`styles.css`](../../../apps/web/src/styles.css). Mobile uses the system font.

## Regenerating assets

### Why

Browsers, iOS, and Android need the logos in specific sizes and formats. These
files are exported from the SVGs above and committed to Git.

### When

Ordinary development, setup, and builds don't require regeneration.

| Change | Action |
| --- | --- |
| `monogram.svg` | Export the Web and Mobile icons |
| `wordmark.svg` | Export the launch images and make the same change in `wordmark-light.svg` |
| `wordmark-light.svg` | Nothing to export; only the root README uses it |
| Shared design tokens | Run `pnpm --filter web tokens:generate`; this updates `apps/web/src/design-tokens.generated.css`, not the logos |
| Electric blue or another logo color | Update the tokens and the SVGs, export both logos, and edit the native files listed below |

### How

There is no export script. Install `rsvg-convert` (from librsvg) and ImageMagick 7
(`magick`), then run the commands from the **repository root**. They overwrite the
committed files.

Set the paths first, in the same shell:

```sh
BRAND=docs/design/brand
WEB=apps/web/public
IOS=apps/mobile/ios/TrainIQMobile/Images.xcassets
ANDROID=apps/mobile/android/app/src/main/res
TMP_ICONS="$(mktemp -d)"
```

**Monogram: Web and Mobile icons**

```sh
icon() {
  rsvg-convert -w "$1" -h "$1" -o "$TMP_ICONS/icon.png" "$BRAND/monogram.svg"
  magick "$TMP_ICONS/icon.png" -alpha off "PNG24:$2"
}

cp "$BRAND/monogram.svg" "$WEB/favicon.svg"
icon 180 "$WEB/apple-touch-icon.png"
for size in 16 32 48; do
  rsvg-convert -w "$size" -h "$size" -o "$TMP_ICONS/$size.png" "$BRAND/monogram.svg"
done
magick "$TMP_ICONS/16.png" "$TMP_ICONS/32.png" "$TMP_ICONS/48.png" "$WEB/favicon.ico"

for size in 40 58 60 80 87 120 180 1024; do
  icon "$size" "$IOS/AppIcon.appiconset/icon-$size.png"
done

icon 48 "$ANDROID/mipmap-mdpi/ic_launcher.png"
icon 72 "$ANDROID/mipmap-hdpi/ic_launcher.png"
icon 96 "$ANDROID/mipmap-xhdpi/ic_launcher.png"
icon 144 "$ANDROID/mipmap-xxhdpi/ic_launcher.png"
icon 192 "$ANDROID/mipmap-xxxhdpi/ic_launcher.png"
```

**Wordmark: launch images**

```sh
launch() {
  rsvg-convert -w "$1" -h "$2" -o "$3" "$BRAND/wordmark.svg"
}

launch 240 82 "$IOS/LaunchWordmark.imageset/wordmark@1x.png"
launch 480 164 "$IOS/LaunchWordmark.imageset/wordmark@2x.png"
launch 720 246 "$IOS/LaunchWordmark.imageset/wordmark@3x.png"

launch 240 82 "$ANDROID/drawable-mdpi/launch_wordmark.png"
launch 360 123 "$ANDROID/drawable-hdpi/launch_wordmark.png"
launch 480 164 "$ANDROID/drawable-xhdpi/launch_wordmark.png"
launch 720 246 "$ANDROID/drawable-xxhdpi/launch_wordmark.png"
launch 960 328 "$ANDROID/drawable-xxxhdpi/launch_wordmark.png"
```

**Clean up**

After the exports, remove the temporary directory from the same shell. The `:?`
check stops the command if `TMP_ICONS` is unset or empty:

```sh
rm -r -- "${TMP_ICONS:?}"
unset TMP_ICONS
```

**Files to update by hand**

- `mipmap-*/ic_launcher_round.png` in the Android resources: the same sizes as
  `ic_launcher.png`, with a transparent circular mask. The original masking
  command was not recorded.
- `drawable/ic_brand_foreground.xml` in the Android resources: contains a copy of
  the monogram's paths and colors. Keep its 70% scale so that Android's icon masks
  don't crop the logo.
- For a change to electric blue: `values/colors.xml` in the Android resources and
  `apps/mobile/ios/TrainIQMobile/LaunchScreen.storyboard`.

### Outputs

| Location | Files | Used for |
| --- | --- | --- |
| `apps/web/public/` | `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` | Browser and home screen icons |
| `AppIcon.appiconset/` (iOS) | `icon-*.png` | App icon; iOS rounds the corners |
| `LaunchWordmark.imageset/` (iOS) | `wordmark@1x.png` to `wordmark@3x.png` | Launch screen |
| `mipmap-*/` (Android) | `ic_launcher.png`, `ic_launcher_round.png` | Launcher icons before Android 8 |
| `drawable-*/` (Android) | `launch_wordmark.png` | Launch screen before Android 12 |
| `drawable/` (Android) | `ic_brand_foreground.xml` | Adaptive icon from Android 8 and splash icon from Android 12 |

### Verification

CI does not check that exported logos match their sources. After exporting:

1. Run `git status` and check that only the expected files changed.
2. Check that the 16 px favicon is still legible.
3. Rebuild the Mobile apps and check the app icon and launch screen on iOS and
   Android, including round Android icons.
4. If you changed the design tokens, run `pnpm --filter web tokens:check`.
