# Selah Seed — approved brand and launch animation

Approved design: Seed to sprout, Lora Regular, title case, three-leaf sprout and soft sage circle, with the tagline “Pause. Reflect. Grow.”

## Palette (exact values from the selected interactive preview)
| Role | Hex |
|---|---|
| Splash backdrop | #EDF0E3 |
| Circle/halo | #DCE5CF |
| Wordmark | #345640 |
| Tagline | #5D725C |
| Stem | #496D4A |
| Top leaf | #4A7751 |
| Left leaf | #7F9D68 |
| Lower leaf | #A0B77F |
| Ground | #AE9373 |

Typography: Lora Regular, 400, 35px wordmark with -1.2px letter spacing at the original preview size; Lora Regular, 13px tagline. Use title case, no uppercase conversion. The bundled Lora font carries SIL Open Font License; see fonts/OFL.txt.

## Animation
At launch, a small seed appears; the curved ground emerges; the stem grows; the lower, left and top leaves unfold in sequence; a soft halo expands; the wordmark and tagline fade in. The final design settles at about 2.4 seconds, followed by a short 180 ms crossfade to the app. No audio or repeated animation. Respect reduced-motion settings.

## Assets
- assets/selah-seed-logo-transparent.png — full brand lockup (transparent, with sage halo)
- assets/selah-seed-symbol-transparent.png — plant symbol (transparent)
- assets/selah-seed-app-icon.png — 1024×1024 opaque square app icon, no text
- assets/selah-seed-splash.png — portrait static splash
- preview.html — interactive replayable demo, open after extracting ZIP
- splash.css, splash.js, fonts/ — integration component and local font (no network dependence)

## Claude handoff prompt
Integrate the supplied Selah Seed brand assets and seed-to-sprout launch animation into my existing web app. Preserve the confirmed colours, Lora Regular wordmark, exact three-leaf layout and tagline. Review the existing project first, then integrate only at the app root/cold launch. Do not replace app architecture or modify authentication, navigation, content, data or existing feature logic. Avoid showing the splash on route changes or re-render. Use the existing application's initialization and loading states underneath the overlay, and do not delay startup beyond the supplied animation. Respect reduced-motion settings. Use the supplied 1024px icon as the source for the web manifest icons, adapting sizes and platform formats as required. Verify mobile layout, dark mode return to existing app, and successful launch in both normal and reduced-motion configurations.

## Vanilla web integration example
Copy splash.css, splash.js and fonts/ together into your public assets folder. Adjust paths for your actual framework. Include:
```html
<link rel="stylesheet" href="/assets/selah-seed/splash.css">
<script src="/assets/selah-seed/splash.js" defer></script>
```
In your app's existing startup routine, after body exists, call exactly once on a cold launch:
```js
SelahSeedSplash.launch();
```
This returns a Promise resolving after the overlay is removed, but don't await it before starting your actual app. To cancel the splash early, call SelahSeedSplash.dismiss(). For React or other frameworks, Claude should adapt startup to the existing architecture and prevent duplicate effect mounts. Don't insert the preview.html into production; it is for reviewing the animation only.
