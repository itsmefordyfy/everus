# EverUs App Store screenshots

Made on 2026-11-24 from real captures of the app (development build, iOS / iPadOS / watchOS 27.2 simulators) with
the demo couple, **Mia and Leo** (Settings → Demo data). **Updated 2026-11-25 for EverUs 1.1 (build 14)**: five new Pro features
folded into the same ten slides (App Store Connect allows ten per device size), and the iPhone / iPad captures of Home, Plans,
Our Story, Connect and the Love notes inbox retaken (see "2026-11-25"). Built like Pawfetti's set: HTML layouts with the device
drawn in CSS and the capture inside it, rendered by headless Chrome at each exact size. Previews of every set are in
`previews/`.

## 2026-11-25 (latest, iPhone only): ten slides, screens only like Bubblie, real profile photos

Owner's requests, same day: "make 10 screenshots", "remove all cards", "just show the screen, similar in Bubblie", "use real profile picture human sample".

- **Ten iPhone slides** (all three iPhone sizes): 01 Two People. One Story. · 02 Every Memory, Kept Together · **03 A Heart Lamp for Two** (the lamp lit in lilac; replaced One Question a Day, owner's request) · 04 Love Notes, Any Day (**the two received letters on Roses and Sky stationery**, owner's request) · 05 Meet Evy · 06 Plan Dates · 07 Play, Grow and Stay Close (Connect; its line now names the daily question instead of the lamp) · **08 Never Miss a Milestone** (was "Never Miss the Days That Matter", shortened so every headline fits on one line) · **09 Connect in Seconds** ("Scan each other’s QR code to pair your phones. No account needed."; replaced Letters for the Right Moment, owner's request) · 10 A Private Space, Just for You. `SHOTS` in `screenshots.html` and `render.py` list the ten. **Slide 03 shows the lamp's real line with Leo's name** ("Leo can feel it now.", owner's request): with Demo data on, `lamp-screen.tsx` always prints `LAMP_STRINGS.demo` ("Demo data: your touch stays on this phone."), so for the capture that string was replaced in the running app (Metro's debugger, memory only, gone after a restart) with the screen's own non-demo lines, `status.dark('Leo', true)` before the touch and `status.you('Leo', true, true)` while held, which is what a linked couple sees with Leo's lamp open. No app code changed.
- **Bubblie's look:** the headline on one line and the supporting line under it, then the screen in a large phone (79 rem wide, 4 rem from the bottom). **The hearts mark alone, centred on top** (as Pawfetti's paw, owner's request the same day; no "EverUs" word), **no zoomed cards, no Evy** on any slide (`CARDS` and `zoom()` are kept in the layout, unused).
- **Real profile photos:** `assets/demo/mia.jpg` and `leo.jpg` are now cropped Unsplash portraits by Vitaly Gariev, both free under the Unsplash License ([ui2jwKpbcBU](https://unsplash.com/photos/ui2jwKpbcBU), [SNvrVyUYyK0](https://unsplash.com/photos/SNvrVyUYyK0); `credits.json` updated), replacing the drawn illustrations, so the demo in the app shows them too. Same file names and size, so no seed change: the installer copies them only when the files are missing, so **an existing simulator or phone keeps the old drawings** until its `Documents/demo/mia.jpg` and `leo.jpg` are replaced and expo-image's cache (`Library/Caches/com.hackemist.SDImageCache`) is cleared. The SVG sources in `assets/demo/portrait-src/` are now unused.
- **All ten iPhone screens retaken** on the iPhone 18 Pro Max (1320 x 2868, demo couple, status bar 9:41): `source/captures/iphone/*-v4.png` (home, story, question, notes, evy, plans, connect, milestones, openwhen, private), used through `IPHONE_V4` in the layout. The photos show on Home and in Our Story's "Added by" line.
- **Slide 09's QR screen** (`captures/iphone/connect-qr-v4.png`): Connect is blocked while Demo data is on, so on the Pro Max simulator Demo data was turned off for the capture (`demoChanged(false)`, the simulator's own empty database, so no name shows under the code) and `createInvite` in `src/features/couple/api/linking.ts` was replaced in the running app over Metro's debugger with one returning a random 64-hex sample code (`everus:///link?invite=…`), so **no invite was written to the server**; Demo data was turned back on and the app restarted (the patch was in memory only). The code in the picture is not a real invite.
- **Letter stationery in the demo:** `features/demo/lib/seed-rows.ts` now gives `demo-n-morning` the `roses` theme and `demo-n-photo` the `sky` theme. The seeder runs once per seed key (`demo:seeded:v3`, unchanged), so an existing demo database keeps plain letters; the simulator's was updated by hand (`UPDATE notes SET theme=…`).
- **App Preview video** (`app-preview/everus-app-preview-886x1920.mp4`): 886 × 1920 portrait, 26.8 s, 30 fps, H.264 High 4.0 (about 7 Mbps), stereo AAC 256 kbps 48 kHz **with background music**, `+faststart`. The music is an original piece made by `source/music.py` from code (no samples, nothing to license): F, Dm, B♭, C at 80 bpm, twice, closing on F; a warm pad, an electric-piano arpeggio, a soft bass and a bell melody the second time, with reverb, a 0.6 s fade-in and a 2.8 s fade-out, peak -3 dBFS, average about -17 dBFS. `preview.py` makes it to the video's length (`source/audio/preview-music.wav`). **Nobody has listened to it yet** (it was checked only by its waveform, spectrum and levels). Seven full-screen clips of the app (Home scrolling, Our Story scrolling, the heart lamp lighting up (with the real "Leo is here" / "Leo can feel it now." lines, as slide 03), the themed Love notes, Ask Evy with "Plan a cozy date night" being typed (never sent, no Gemini call), Plans scrolling, Milestones scrolling), each after a 1.3 s title card in the screenshots' style, cross-faded, ending on an EverUs card. App Review 2.3.4 allows only screen captures of the app plus text, so there is no device frame. Rebuild: `python3 assets/store/app-store/source/preview.py [ffmpeg]` (needs an ffmpeg with libx264: none is installed on this Mac, the build used the `imageio-ffmpeg` package's binary in a throwaway venv). Raw recordings are in `source/captures/preview/` (`xcrun simctl io <udid> recordVideo --codec=h264` on the Pro Max while Metro's debugger scrolled with `scrollTo` every 16 ms and typed through the input's `onChangeText`); the title cards are rendered into `app-preview/cards/` (not for upload). Recording notes: the simulator recorder writes frames only when the screen changes and drops the last ones when stopped, so each typing clip clears its text before the recording stops (the script cuts before that); leaving a screen with typed text, and opening a single note (`/notes/<id>`), raise a native "Discard what you wrote?" alert that only a restart removes. **Not checked:** the upload in App Store Connect, the poster frame (pick it there), a real device.
- **iPad, same ten slides** (2026-11-25, owner's request): both iPad sizes carry the iPhone set's ten slides, headlines and order in the same look (the hearts mark alone on top, the headline on one line, the line under it, the iPad's own screen in a large case, no cards, no Evy; `screenshots.html` iPad branch). All ten retaken on the iPad Pro 13-inch (M5) simulator (2064 x 2752, status bar 9:41 AM Wed Nov 25, real photos, themed letters) as `source/captures/ipad/*-v4.png`, with the lamp lit and "Leo can feel it now." and the QR screen made the same way as the iPhone's (demo off for the capture, a sample invite, no server call, demo back on). On the iPad the lamp's colour is red (each simulator keeps its own demo database).
- **Apple Watch, five screens retaken in one session** (one clock, 6:46): 01 the heart lamp lit on the Us page (`-lamplit 1`), 02 Coming up (Next visit in 9 days, Lisbon to San Francisco, then Leo's birthday in 14 days), 03 Today, 04 Send a note, 05 Sent to Leo. Raw captures `source/captures/watch/v3-*.png`, `render.py watch-raw` copies them (`WATCH_RAW`). Built with `xcodebuild -project ios/EverUs.xcodeproj -target EverUsWatch -sdk watchsimulator -configuration Debug SYMROOT=<folder>` and launched on the Series 12 46 mm simulator with `-snapshotb64` (Mia & Leo, start 2023-05-14, the demo's next visit, birthday and dinner) and `-screen`.
- **iPhone Duo, same ten slides** (2026-11-25, once the owner held the Duo open flat in DeviceHub): `duo-inner-2853x2007/` carries the ten slides with the hearts mark on top (Ulamin's landscape layout otherwise), from new captures `source/captures/duo/*-v4.png` (2853 x 2007, inner display port `--display=<Display class 0 UUID>`, real photos, themed letters, Pro in demo on (`demoPlusChanged(true)`), the lamp lit with "Leo can feel it now." and the QR screen with a sample invite as on the other devices). The lamp's first visit raised the camera prompt: `simctl privacy grant camera` plus `simctl spawn <udid> launchctl stop com.apple.SpringBoard` cleared it, and a second grant and relaunch removed the "Allow camera access" hint. Home's seconds counter is mid-roll in most frames: take a dozen and keep a clean one (the same was true on the iPad, whose slide 01 was retaken). The website's Duo images (`duo-home-v2`, `duo-story-v3`, `duo-plans-v2`) come from the same captures.
- **Website** (`fordytech-marketing`): the heart lamp styles screen is now `public/everus/media/lamp-styles-v3.webp` (780 x 1696, the lamp lit in lilac with the Style panel open and "Leo can feel it now."; `screens.lampStyles` version 3). The Watch "On Free, a glance" frame (`usFree`, `watch-us-free-v1.webp`) was already removed in that repo's working copy. Pushed to `main` and live on everus.fordytechsolutions.com (2026-11-25), with the real-photo Home, Our Story, memory, Us and iPad/Duo screens.

## 2026-11-25: core features only, profile pictures, Duo like Ulamin, header

Owner's requests, in this order of the files:

- **Core and important features only: seven slides** on iPhone, iPad and Duo: 01 Two People. One Story. (Home) · 02 Every Memory (Our Story) · 03 One Question a Day · 04 Love Notes · 05 Meet Evy · 06 Plan Dates · 07 Never Miss the Days That Matter (Milestones). **Dropped:** Play, Grow and Stay Close (Connect), Letters for the Right Moment (Open when / capsules) and A Private Space. The old files are in `screenshots/superseded-2026-11-25/` (not for upload). **Apple Watch: five** (01 Us, 02 Coming up, 03 Today, 04 Send a note, 05 Note sent); the sent / anniversary / both-answered / next-visit variants are in the same superseded folder. The layout's `SHOTS` and `render.py`'s `SHOTS` / `WATCH_RAW` list the seven and five.
- **iPhone Duo set is landscape, as Ulamin's** (`duo-inner-2853x2007/`): the headline and one line across the top, the opened display below, **nothing else**: no zoomed card, no Evy, no empty area under the device, and **no fold line** (the faint vertical line was drawn by the layout: `.duo .fold` in `kit.css` and the `fold` div in `kit.js`, both removed). The Duo lines are shorter (`DUO_SUPPORT` in `screenshots.html`) so each fits one row. The device is 66 rem wide, 3.4 rem from the bottom.
- **Profile pictures in the demo** (`assets/demo/mia.jpg`, `leo.jpg`, 600 × 600): the demo couple's `people.photo` now points at them (`features/demo/lib/seed-rows.ts`, `photos.ts`; seed key `demo:seeded:v3`, so an existing demo database is filled again). **They are illustrations drawn for the demo, not photographs** (sources `assets/demo/portrait-src/*.svg`, rendered by Chrome; listed in `credits.json`): Picsum's Unsplash set has no usable front-facing portraits and no real person's face was used. To use real portraits, drop two 600 × 600 JPEGs over `mia.jpg` / `leo.jpg`, delete the demo database and recapture.
- **Retaken with the pictures showing** (iPhone 18 Pro Max and iPad Pro 13 M5, demo couple, Plus in demo on): Home, Our Story, Love notes, Ask Evy, Plans and Milestones in `source/captures/iphone/` and `/ipad/` (same names; the Daily question capture was **not** replaced: it has no avatars and today's question is shorter, which moves the crop of the Past-questions card; `question-v3.png` is the new one if wanted, with `pastQuestion` set to `['question-v3', [44, 1348, 1276, 2093]]`, untested). The originals are in `source/captures/superseded-2026-11-25/`. Home now shows Mia's and Leo's round pictures instead of the M and L initials, and Our Story's "Added by" lines show them. The zoomed cards never show an avatar, so none was retaken. Note: the iPad Home "Right now" card reads "Afternoon / Afternoon" under You (the real clock at capture time).
- **NOT retaken: the iPhone Duo captures** (`source/captures/duo/`). The Duo's inner display only captures while Xcode's Device Hub holds the Duo open; booted from the command line its display is black and the app does not launch. **So the Duo slides still show the old screens: Home with the M and L initials, and the older Our Story, Love notes and Plans.** To finish: open the Duo in Device Hub, take the seven captures at 2853 × 2007 into `source/captures/duo/` (home, story, question, notes, evy, plans, milestones) with Demo data on, and run `python3 assets/store/app-store/source/render.py duo`.
- **Header (21:9 and 16:9): Evy sits right beside the title** (no gap): the words and Evy are one group, measured from the rendered lines and centred in the Art Safe Area (`wordsAndEvy()` in `promo.html`). Header and search images re-rendered; the search story image uses the new Home capture.
- Contact sheets in `previews/` were rebuilt (`header-and-search-contact-sheet.png` and `previews/safe-area/` were not).

## What goes where in App Store Connect

| Folder | Files | Slot |
|---|---|---|
| `screenshots/iphone-1206x2622/` | 10 | iPhone with Dynamic Island, medium display (**required**) |
| `screenshots/iphone-1179x2556/` | 10 | The same group's other accepted size (upload one size per group) |
| `screenshots/iphone-1320x2868/` | 10 | iPhone with Dynamic Island, large display |
| `app-preview/everus-app-preview-886x1920.mp4` | 1 | App Preview, iPhone (886 × 1920 portrait, 26.8 s, with music); `app-preview/cards/` are its title cards, not for upload |
| `screenshots/ipad-13-2048x2732/` | 7 | iPad 13-inch (**required now that the build supports iPad**); `ipad-13-2064x2752/` is the same set at the iPad Pro M5's native size (upload one) |
| `screenshots/duo-inner-2853x2007/` | 7 | iPhone Duo, inner display, the Duo opened flat, landscape (2853 × 2007, accepted as the portrait size is) (not required until April 2027 for apps built with the iOS 27.1 SDK or later) |
| `screenshots/apple-watch-series12-416x496/` | 5 | Apple Watch (Series 12 / Ultra-class size): **the watch's screen only**, no wrist, band, frame or text, as Pawfetti's set (owner, 2026-11-24): 01 Us, 02 Coming up, 03 Today, 04 Send a note, 05 Note sent, 06 Thinking of you sent, 07 Anniversary day, 08 Both answered, 09 Next visit (1.1) |
| `header/everus-header-21x9-3840x1646.png` | 1 | Product page header, 21:9 |
| `header/everus-header-universal-16x9-5244x2950.png` | 1 | 16:9 (PNG only): the header's other shape, also usable for search results |
| `search-results/*-3x2-3840x2560.png`, `*-3x2-1920x1280.png`, `*-16x9-5244x2950.png` | 4 messages × 3 | Search results: 01 story, 02 question, 03 notes, 04 evy (pick one message per page) |
| `subscription/everus-pro-monthly-1024.png`, `…-yearly-1024.png` | 2 | Each EverUs Pro plan's image (1024 × 1024, opaque RGB): win-back offers, offer codes and App Store promotion. The ivory mark, a PRO pill, the plan and its length, no price (`promo.html?id=subscription`, `render.py subscription`) |
| `APP_STORE_LISTING.md` | | Name, subtitle, promotional text, keywords, description, App Review notes |

Every export is an opaque RGB PNG (App Store Connect refuses alpha) at its exact size.

## The ten slides (same order, headline and line on iPhone, iPad and Duo)

| # | Headline / line | Screen | Zoomed card (iPhone and Duo) |
|---|---|---|---|
| 01 | Two People. *One Story.* / Your days together, the moments you keep and the ones still ahead. | Home | Together for |
| 02 | Every Memory, *Kept Together* / Photos, places and the day it happened, pinned on a shared map. | Our Story (with the map-pin button) | **Memory map** (Pro) |
| 03 | One Question *a Day* / Answer apart, then see each other’s answers once you both have. | Daily question | A past question with both answers |
| 04 | Love Notes, *Any Day* / Letters on lovely stationery, sealed with your own colour and monogram. | Love notes | **A sealed envelope**, ruby seal with a monogram on blush paper (Pro) |
| 05 | Meet Evy, *Your Companion* / Date ideas, the right words for a message, and a kind ear. | Ask Evy | Evy beside the device |
| 06 | Plan Dates *You’ll Both Love* / Date ideas, a shared calendar and visits to plan when you’re apart. | Plans | **A planned visit** from the visit planner (Pro) |
| 07 | Play, Grow and *Stay Close* / Quizzes, challenges and a heart lamp that glows in your colour. | Connect | **The heart lamp lit in lilac** (Pro lamp styles) |
| 08 | Never Miss the *Days That Matter* / Anniversaries and milestones on both phones, and a Year in Love to look back on. | Milestones | **Year in Love** hero card (Pro) |
| 09 | Letters for the *Right Moment* / Open-when letters and time capsules that wait for their day. | Open when | A time capsule |
| 10 | A Private Space, *Just for You* / Your journal and mood stay on your phone, never shared. | Private space | — |

**What changed in 1.1:** slides 02, 04, 06, 07 and 08 changed their line and zoomed card; 01, 03, 05, 09 and 10 are as before. The
old "Play, Grow and Stay Close" line (quizzes, This or That, challenges, weekly check-ins) became "Quizzes, challenges and a heart lamp";
the visit planner went into 06 and Year in Love into 08 instead of adding slides. The iPad set has no zoomed cards (as before), so its
slides carry the new lines over their screens; the Duo set uses wider crops of the same cards (`CARDS` third value) and a smaller
device on the slides with a 1.1 card, so the card has room.

**Free and Pro:** 02 (memory map), 04 (envelope seals), 06 (calendar, visit planner), 07 (quizzes, heart lamp styles), 08 (Year in Love)
and 09 (open-when letters, time capsules) show EverUs Pro features, and 05's Evy shows the Free "3 of 3 free messages" line. Nothing on the images claims a feature is
free. If the listing should show Free screens only (CarMind's rule), swap those slides.

Apple Watch (2026-11-24, redone after Pawfetti's set; 2026-11-25 added **09 Next visit**, the Coming up page with the visit countdown at its top): nine raw screens of the demo couple's snapshot in states, captured
with the Watch app's DEBUG launch arguments (`-snapshotb64`, `-screen glance|comingup|today|notes|sent`, `-note love`;
variants: a pulse just sent, today an anniversary, both answered), no framed images (the owner wants the screen only; `screenshots-watch.html` and `render.py watch` remain
if framed art is ever wanted). The Watch simulator's clock reads its own time (3:11), as watchOS has no status bar override.

**Header and search results** (`source/layouts/promo.html`): ivory paper, the headline "Your story, kept together." and Evy
inside each shape's Art Safe Area (the boxes from Apple's templates, in the layout's comment), the demo couple's memory prints
around it (decoration that may be cut); the search images add a real iPhone screen. The tagline "Two people. One story." is
not used so the header doesn't repeat the subtitle. `render.py guides` writes copies with the safe area outlined into
`previews/safe-area/` (not for upload); `previews/header-and-search-contact-sheet.png` shows them all.

## How it's made

- `source/captures/{iphone,ipad,duo,watch}/`: the unedited simulator captures. iPhone 18 Pro Max (1320 × 2868),
  iPad Pro 13-inch (M5) (2064 × 2752), iPhone Duo inner display (2853 × 2007, held open in Xcode's Device Hub),
  Apple Watch Series 12 46 mm (416 × 496). Status bars at 9:41 (`simctl status_bar … override`; the Watch can't be
  overridden, so it reads 1:55).
- `source/layouts/`: `screenshots.html?set=iphone|ipad|duo&id=01…10` and `screenshots-watch.html?id=01…03`, sharing
  `kit.css` / `kit.js`. 1rem = 1% of the canvas width, so one layout renders natively at every size. Zoomed cards are
  crops of the iPhone captures (boxes in `CARDS`), never redrawn UI; the iPad and Duo slides reuse them (same cards).
- `source/art/`: the logo mark (`assets/brand/everus-mark.svg`) and Evy (`hero.webp`, from `assets/images/evy`).
- `source/render.py`: `python3 assets/store/app-store/source/render.py [iphone ipad duo watch watch-raw]`. Needs Google
  Chrome and Pillow; the fonts are the app's own (`assets/fonts`), so no network.

## To capture again

1. A development build on the simulator, this repo's Metro on 8081. Turn on Demo data (Settings → Demo data) and finish
   onboarding, or over Metro's debugger: dispatch `demoChanged(true)` and `onboardedChanged(true)` from
   `src/store/settings-slice.ts` on `store` (`src/store/index.ts`), then `DevSettings.reload()`.
2. **Dev builds only:** on a fresh simulator the demo installer can hang downloading its photos from Metro
   (`Asset.downloadAsync` never settles; the screen stays blank). Copy `assets/demo/*.jpg` into the app container's
   `Documents/demo/` first (the installer skips files already there). Release builds bundle the photos.
3. Mute LogBox (`LogBox.ignoreAllLogs(true)`) and turn Fast Refresh off (`DevSettings.setHotLoadingEnabled(false)`),
   open each screen with expo-router's `router.navigate(...)`, capture with `xcrun simctl io <udid> screenshot`. The
   Duo's open display needs `--display=<Display class 0 port UUID>` from `simctl io <udid> enumerate`.
4. Home's seconds roll with an animation: take a few captures and keep one where they are still.
5. The letter on slide 04 had the **Roses** stationery set in that simulator's demo database
   (`UPDATE notes SET theme='roses' WHERE id='demo-n-letter'`); the demo seed itself is unchanged.
6. Watch: build `EverUsWatch` from `ios/EverUs.xcodeproj` (`xcodebuild -project … -target EverUsWatch -sdk watchsimulator`;
   the workspace has a CocoaPods scheme of the same name), install it, and launch with `-snapshotb64 <base64 snapshot>
   -screen glance|comingup|today|notes` (DEBUG-only arguments in `targets/watch/ContentView.swift`).

## 2026-11-25: EverUs 1.1 captures

New raw captures in `source/captures/iphone/` (iPhone 18 Pro Max, 1320 × 2868, demo couple, **Settings → Developer → "Plus in demo" on**):
`lamp-style-v2` (lamp lit in lilac with the Style panel), `lamp-hearts-v2` (the panel scrolled to Hearts this month: 3 and 6 this month,
2 and 4 last), `envelope-composer-v2` (New note → Envelope, ruby seal, ML, blush paper), `envelope-arrival-v2` and `…-gold-v2` (the
sealed-envelope stage), `recap-top-v2`, `recap-moments-v2`, `recap-places-v2` (Year in Love), `memory-map-v2` and `memory-map-list-v2`
(Apple Maps, four pins), `visit-planner-v2`, `visit-form-v2` (editing a plan) and `visit-form-empty-v2`, `home-long-distance-v2`
(the Next visit card), and the retaken screens `home-v2`, `notes-v2`, `story-v2`, `connect-v2`, `plans-v2` (also in `captures/ipad/`,
2064 × 2752). `captures/watch/09-next-visit.png` is the Watch's Coming up page. The layout's `RECAPTURED` map points the iPhone and iPad
sets at the `-v2` files; the Duo set keeps its older screens (**its Love notes, Our Story and Connect screens are stale**: the Duo's open
inner display can only be captured with Xcode's Device Hub holding the Duo open, and it was not).

The demo seed gained what these screens need (`features/demo/lib/seed-rows.ts`, seed key `demo:seeded:v2`): Long distance on (Leo in
Lisbon, last visit 33 days ago), three visit plans (one booked 9 days ahead, one booked-not 96 days ahead, one past), 14 hearts across
this and last month, and coordinates on the four trips (Santorini, Tuscany, Bruges, Cappadocia). An existing demo database may keep its
old rows (the seeder runs once per seed key and was not checked against an older database); delete `everus-demo.db` in the app's `Documents/SQLite` to see the new ones.

New simulator steps learned:
- A first-time system alert (the camera prompt the heart lamp raises for the torch) cannot be tapped and **survives relaunching**; it
  only goes with `xcrun simctl spawn <udid> launchctl stop com.apple.SpringBoard`. `simctl privacy … grant camera` did not stop the prompt;
  patching `ExpoCameraManager`'s two permission methods over Metro's debugger before opening `/lamp` did.
- `router.dismissAll()` before each `router.navigate()`: a navigate from a sheet stacks sheets (the first captures showed two).
- Press a button without a tap by walking `__REACT_DEVTOOLS_GLOBAL_HOOK__.getFiberRoots(1)` for an `onPress` whose
  `accessibilityLabel` or text matches; a screen's scroll position is `scrollTo` on the ScrollView fibers' `stateNode`.
- The sealed-envelope stage: `showSampleArrivals('note')` from `src/features/notes/lib/sample-arrivals` (call it three times for the
  ruby/blush "AL" letter, four for gold/midnight); `getSamples().forEach(clearSampleArrival)` removes it. The memory map renders in
  the iOS simulator (Apple Maps tiles).
- Several simulators can share one Metro: pick the target by `deviceName` in `/json/list`. The Pro Max (1320 × 2868) and iPad Pro 13-inch
  M5 (2064 × 2752) both took the same dev build from `DerivedData`.
- The Watch: `xcrun simctl install <watch> …/Debug-watchsimulator/EverUsWatch.app`, then `simctl launch <watch> com.fordytechsolutions.everus.watchkitapp -snapshotb64 <base64 snapshot> -screen comingup`
  (snapshot JSON fields are in `targets/watch/Models.swift`; `visit: {date, title}` shows the Next visit card).
- Home's seconds counter rolls with an animation: shoot several frames about 0.4 s apart and keep a clean one.

**Not checked:** the images in App Store Connect's own preview.

## 2026-11-25: memory map recapture (redesigned Memory map screen)

The Memory map screen was redesigned (full-bleed Apple Maps map, floating "N memories in N places" card with a Map / List switch,
bottom card for the picked pin). New raw captures in `source/captures/iphone/` (iPhone 18 Pro Max, 1320 x 2868, demo couple, Plus in demo on,
status bar 9:41): `memory-map-v3` (map view, **Santorini sunsets** picked: pins and the photo card with its two photos and Open memory) and
`memory-map-list-v3` (List view, a section per place; not used on a slide). Reached without taps over Metro's debugger: `router.navigate('/memory/map')`,
then the pin's Marker `onPress` (a fiber with `coordinate` and an `accessibilityLabel` of the memory title; a plain text match hits the list row and
opens the memory instead), and the List switch the same way. The layout's `CARDS.memoryMap` now points at `memory-map-v3` (phone crop `[44, 1130, 1276, 2790]`: the pins and
the photo card; the floating count card is above the crop). Re-rendered: slide 02 in the iPhone sets (1179 x 2556, 1206 x 2622, 1320 x 2868) and the iPad sets were re-rendered too
(the iPad slide 02 shows no zoomed card, so it is unchanged). Pins are heart pins (the app's current code), the photos are in the bottom card.

**Not done:** the iPhone Duo set. Its slide 02 still has the old map card (and the Duo's `CARDS.memoryMap` second box now points at the lower part of `memory-map-v3`, the photo card, so the next `render.py duo` will use the new capture; check that slide when it is re-rendered). `memory-map-v2` and `memory-map-list-v2` are now unused spares.

## 2026-11-25: Watch heart lamp and Pro lock, lamp Style panel "shared" line

Four new raw Watch captures in `source/captures/watch/` (Apple Watch Series 12 46 mm, 416 x 496, demo couple Mia & Leo, `-snapshotb64` with the
Coming up snapshot values; Leo answered, I haven't): `10-us-lamp-lit` (Us page, Pro, lamp lit and glowing red with "Thinking of you / Touch the heart",
launched with the new DEBUG `-lamplit 1`), `11-us-free-locked` (Free: `plus:false`, dark lamp, "Pro to send"), `12-today-pro` (Today page with Send a note) and
`13-today-free-locked` (Free: locked "Send a note · Pro" row and its note). Site copies in the marketing repo's `public/everus/media/`: `watch-us-v2.webp`,
`watch-us-free-v1.webp`, `watch-today-v2.webp`, `watch-today-free-v1.webp` (PNG to WebP, quality 82, size kept). The Watch target was built with
`xcodebuild -project ios/EverUs.xcodeproj -target EverUsWatch -sdk watchsimulator -configuration Debug SYMROOT=<folder>` (no prebuild) and installed with `simctl install`;
the clock on the Watch reads its own time (12:10).

iPhone: `source/captures/iphone/lamp-style-shared-v1.png` (iPhone 18 Pro Max, 1320 x 2868, status bar 9:41, demo couple, Plus in demo on) is the heart lamp lit in lilac with the
Style panel open, showing the new line "The look is shared: when either of you changes it, it changes on both phones." under Lamp colour. Site copy `lamp-styles-v2.webp` (780 x 1696, quality 82).
Made over Metro's debugger (`router.navigate('/lamp')`, camera permission patched, LogBox muted): press Style, press the Lilac swatch's `onPress`, and call the lamp Pressable's
`onPressIn` ("Heart lamp. Touch and hold to light …") to light it. The slide layouts still use the older `lamp-style-v2.png`; point `CARDS` at the new file if the line should show there.

## 2026-11-25: Our Story recapture (Liquid Glass header buttons)

`source/captures/iphone/our-story-glass-v1.png` (iPhone 18 Pro Max, 1320 x 2868, demo couple, Plus in demo on, status bar 9:41): Our Story, Timeline, all 10 memories, scrolled to the top, with the header's memory-map pin, scrapbook book and the burgundy plus as Liquid Glass buttons. Site copy `story-v3.webp` in the marketing repo's `public/everus/media/` (780 x 1696, full-frame resize of the PNG, quality 82). Reached over Metro's debugger with `router.navigate('/story')`; the debugger socket needs `Origin: http://127.0.0.1:8081` (with `http://localhost:8081` Expo terminates the connection at once). The first card now reads "November 23, 2026" (the demo seed's dates are relative to when that simulator's database was seeded); the slide layouts still use `story-v2.png`.
