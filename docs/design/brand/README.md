# Brand assets

`monogram.svg` is the editable option C source; `wordmark.svg` is the splash
wordmark, outlined from the Web header's Space Grotesk bold typeface with its
existing tight spacing. The application headers remain text. Both assets use
Electric Endurance's Electric Blue `#3939E8`, white `#FFFFFF`, and magenta
`#DB4BC3`. Raster antialiasing introduces intermediate edge colors.

`wordmark-light.svg` is the documentation variant for light backgrounds: it
uses the same paths and magenta accent, with Electric Blue lettering. The root
README selects the original white-lettered wordmark for dark backgrounds.

## Exporting

The checked-in files were exported with `rsvg-convert` (librsvg) and ImageMagick,
without a project dependency. Run these examples from the repository root.

- Copy `monogram.svg` to `apps/web/public/favicon.svg`. Render it at 180×180
  for `apple-touch-icon.png`. Render 16, 32 and 48 px PNGs and combine them
  with `magick 16.png 32.png 48.png apps/web/public/favicon.ico`.
- Render opaque square PNGs for the iOS app icon at 40, 58, 60, 80, 87, 120,
  180 and 1024 px; filenames and slots are in
  `apps/mobile/ios/TrainIQMobile/Images.xcassets/AppIcon.appiconset/Contents.json`.
  Strip alpha with `magick input.png -alpha off PNG24:output.png`. Do not
  round corners: iOS applies its own mask.
- Render `wordmark.svg` at 240×82, 480×164 and 720×246 for the iOS
  `LaunchWordmark.imageset`. For Android's pre-12 launch background, render it
  at 240×82 dp using the mdpi, hdpi, xhdpi, xxhdpi and xxxhdpi scale factors
  1, 1.5, 2, 3 and 4 in the corresponding `drawable-*` folders.
- Render the Android legacy launcher PNGs at 48, 72, 96, 144 and 192 px in
  the corresponding `mipmap-*` folders. For the round variants, apply a
  circular alpha mask. Adaptive icons use `drawable/ic_brand_foreground.xml`
  over `brand_electric`; update its paths when changing the source. Its 70%
  scale keeps the artwork within the central 66/108 safe circle. Android 12+
  also uses this foreground for the system splash icon.

For example, `rsvg-convert -w 180 -h 180 -o output.png
docs/design/brand/monogram.svg` renders a square icon. Inspect the small favicon
and all native masks after exporting.
