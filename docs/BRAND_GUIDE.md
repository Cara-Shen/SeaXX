# SeaXX brand and interface colors

Updated 2026-11-10. D-070 confirms **SeaXX** as the public product name and adopts the owner's Blue Radiance / Blazing Yellow reference screenshots and white ribbon-fish design. This replaces the provisional name and cobalt/clownfish treatment, not the MVP scope or data model.

D-071 follow-up: use the cleaned original-reference fish artwork for install/Home branding, not the simplified approximation. User avatars are a separate six-creature family; the owner explicitly allows independent illustration palettes. The screen palette below applies to the app icon/interface, not every avatar. See `DECISIONS.md` for activation/client compatibility boundaries.

## System appearance

D-085 preserves the light palette below. In dark mode, use the Night tokens for canvas, surfaces, text, links and error states. Keep bright brand fills paired with dark ink. Photos, generated covers and illustrations keep their authored colors.

## Light palette

| Token | sRGB | Use |
| --- | --- | --- |
| Blue | `#58C9D5` | Main action fills, selected marks, brand background and cover accents |
| Readable blue | `#126B78` | Small links, hashtags, selected labels and functional strokes on white/pale blue |
| On blue | `#123C43` | Text/icons on the bright blue action surface |
| Pale blue | `#E8F7F9` | Selected/grouped surfaces without adding a second saturated blue |
| Yellow | `#FEE813` | Small title accents and cover sun/collage details |
| Pale yellow | `#FFFBD8` | Restrained supporting surfaces, with dark `#514B12` ink |
| Canvas / cards | `#F8FAFA` / `#FFFFFF` | Neutral backgrounds and long reading |

The blue screenshot is labeled **PANTONE 14-4816 TCX Blue Radiance**, and yellow **12-0643 TCX Blazing Yellow**. Values above are sampled from the screenshots after converting their embedded Display profile to sRGB; they are not asserted official Pantone digital conversions or print specifications. Source center samples before conversion were `(102,199,212)` and `(249,233,55)`, respectively.

Keep white space, normal typography and existing layout. Bright fills must not carry low-contrast white button text. The shared tokens and the main text-pair contrast tests live in `mobile/src/constants/brand.ts` and `mobile/tests/brand.test.mjs`. Red still communicates destructive/error actions; do not recolor safety states just to match the brand. User photos remain unchanged.

## Fish and assets

The install/Home fish now uses the screenshot-cleaned reference artwork, retaining the original large loop/head, leaf tail, eye and folded surfaces. Search, heart, star, settings and navigation retain distinct functional outlines. Uploaded user photos remain owned images; default people use the separate avatar family below.

Current install master: `mobile/assets/brand/seaxx-icon-reference.png`, cleaned with built-in image editing from the supplied screenshot. `mobile/scripts/build-brand-assets.cjs` derives RGB/no-alpha install/Home/fav/splash files from that raster and the adaptive foreground. The older `seaxx-icon.svg`/`seaxx-mark.svg` are retained for history/Android monochrome fallback, not as the install master. No screenshot controls/margins or baked corner mask are included. Image editing is not a claim of pixel-identical original artwork or trademark clearance.

Six original local SVG/PNG illustrations live under `mobile/assets/avatars/`: `whale-v1`, `ray-v1`, `jelly-v1`, `shell-v1`, `turtle-v1`, `nautilus-v1`. Their muted violet/coral/purple/sand/sage/peach palettes are independent of UI theme tokens. Rebuild with `build-avatar-assets.cjs`; preview is `assets/avatars/preview.png`. Selection controls keep accessible blue/neutral styling, labeled ≥44pt targets and an explicit selected check. Never randomize again on render or replace a user's photograph automatically. Preserve versioned asset IDs for stored choices.

The iOS config now points to the new PNG instead of the old Expo Icon Composer asset. Keep the existing bundle ID, URL scheme, version, build number, EAS identity and backend unchanged. This source update does not build or upload a new TestFlight version. Installed launcher/splash changes require a subsequent authorized native build/update; a JS refresh alone does not replace them. No cloud migration, content/identity write, invitation or existing v1 snapshot modification is part of the branding change.

Config reference: [Expo SDK 57 app configuration](https://docs.expo.dev/versions/v57.0.0/config/app/). The `.easignore` still excludes generated native folders; keep the app configuration and these source assets as the build inputs.

Authorized follow-up on2026-11-10: the owner requested packaging/upload after the source-only work above. Version1.0.0 build4 reuses the existing identity, preview environment and frozen signing; actual IPA checks confirm new palette/avatar/install icon. See `evidence/brand-delivery-20261110.json` for current upload/Apple status. This does not authorize broader distribution or constitute installed-phone visual acceptance.

## Validation boundary

Check source assets, contrast, actual component elements, type/lint, full Node regression and the iOS JS export before handoff. Browser policy blocked observation of the old failed local tab in this run; no alternate browser/workaround is used. New in-app appearance on a live Web page and the installed iPhone remains visual acceptance, not a claimed screenshot pass. A local brand board illustrates assets/colors only, not a live app capture.
