# EverUs App Store listing (English)

Written 2026-11-24 from the app as built (`CLAUDE.md`, the plan table `features/subscription/strings.ts` `PLAN_ROWS`) and the
website's Privacy Policy wording; **updated 2026-11-25 for EverUs 1.1 (build 14)**: heart lamp styles, envelope seals, Year in Love,
the memory map and the visit planner (all EverUs Pro). Keep them in step when a feature or a Free/Pro limit changes.

Name (30 max): **EverUs** (as in the app; the owner's to change)

Subtitle (30 max, suggested; the keywords below leave out its words, since Apple already indexes them)
Couples app: memories & dates

Promotional text (170 max, 158 used; can be changed without a new build)
Count your days, keep memories on a map, answer a question a day and light up their phone with a heart lamp. New: your Year in Love recap and a visit planner.

Keywords (100 max, comma-separated, no spaces; 99 used; 1.1 swapped `counter` for `map,recap`)
relationship,anniversary,love,partner,boyfriend,girlfriend,long,distance,question,journal,map,recap

Description (4000 max)

EverUs is a private home for two people who are already together. Count the days since your story began, keep your memories, answer one question a day, plan dates and send little notes, on your phone and your partner's. No account, no email, no ads.

CONNECT WITH A QR CODE
One of you shows a code, the other scans it, and you're connected. EverUs tells you what will be shared before you confirm. It works on your own phone before you connect.

WHAT YOU CAN DO
• Days together: a live counter of your years, months and days, and a countdown to your anniversary
• Our Story: memories on one timeline with photos, the day and the place, albums, favorites and a map (Pro)
• A question a day: answer on your own, then see each other's answers once you both have
• Love notes: notes on lovely stationery, sealed in an envelope with your own seal, monogram and paper (Pro)
• Heart lamp: touch it and their lamp lights up and buzzes; choose its colour and heartbeat and see your hearts this month (Pro)
• Plans: date ideas, a wishlist and a bucket list, with a vote on each
• Milestones: anniversaries, birthdays and the days that matter, reminded on both phones
• Year in Love: your year in memories and milestones, to share as a card or PDF (Pro)
• Play and grow: This or That, conversation starters, challenges
• Open-When letters and time capsules, sealed until their day
• Budgets and savings for dates and trips
• Long distance: both clocks, the best time to talk, a countdown to your next visit and a visit planner for flights and cost (Pro)
• A private journal and mood tracker, only on your phone
• Nine widgets for your Home and Lock Screen, including Next visit (Pro)

APPLE WATCH, IPAD AND IPHONE DUO
On Apple Watch, see your days together and what's coming up at a glance. With Pro, touch the heart lamp on your wrist to send a heart, send a ready-made note, and count down to your next visit. Also on iPad and iPhone Duo.

MEET EVY
Evy, the Love Bunny, is your AI companion. Ask her to help you word a message, find date ideas, think of a gift or find a memory. She is warm and brief, never takes sides, and is not a therapist or professional advice. Evy needs internet and can be wrong. What you send her is processed by a third-party AI service; your journal never is.

PRIVATE BY DESIGN
Your story lives on your phones first and works offline. Your connection and your couple's data are encrypted, and only the two of you can read it. Your journal, mood and chats with Evy stay on your phone. On iPhone, EverUs backs up to your own iCloud.

FREE AND PRO
Free includes the days-together counter, 50 memories with up to 4 photos each, 10 milestones, the daily question, This or That, conversation starters, date ideas, a wishlist and bucket list, text notes, the heart lamp, one challenge at a time, one budget and one savings account, long-distance mode, the private journal and mood, the Apple Watch glance, automatic iCloud backup, the Days together widget and 3 messages with Evy.

EverUs Pro adds unlimited memories with video, albums, a scrapbook PDF and the memory map, every challenge, quizzes, weekly check-ins, photo, voice and scheduled notes, envelope seals and monograms, heart lamp styles, Open-When letters and time capsules, the shared calendar with date planning, travel and goals, the visit planner with a Lock Screen and Watch countdown, hearts and notes from Apple Watch, Year in Love, unlimited budgets and savings, every theme and widget, a backup file you keep, and unlimited chat with Evy (fair use applies) with her drafts, ideas and recaps. One subscription covers both of you.

EverUs Pro is a monthly or yearly subscription. Payment is charged to your Apple Account at confirmation of purchase. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the period. Manage or cancel them in your App Store settings.

Terms of Use (EULA): https://everus.fordytechsolutions.com/terms
Privacy Policy: https://everus.fordytechsolutions.com/privacy
Support: https://everus.fordytechsolutions.com/support

## What's New in the next release (draft, 2026-11-25; add to it until the build)

• The heart lamp's light now stays on, steady, for as long as your partner holds their lamp, and turns off when they let go. Quick taps no longer flash it.
• "Thinking of you" now opens the heart lamp.
• Opening the lamp no longer replays an earlier heart: it lights only when your partner is touching theirs.

## What's New in 1.1 (4000 max; plain text, paste into App Store Connect)

New in EverUs Pro
• Heart lamp styles: pick the colour your lamp glows, a heartbeat for how your phone feels their touch, and see your hearts this month.
• Envelope seals: seal a letter in your own colour, with a monogram, on linen, kraft, blush or midnight paper. They see it when they open it.
• Year in Love: a look back at your year together in memories, milestones and moments, to share as a card or a PDF.
• Memory map: see where your memories happened on a map, or as a list.
• Visit planner: plan each visit when you are apart, with flights, cost and notes, a Next visit widget for your Lock Screen and a countdown on Apple Watch.
• Apple Watch: the heart on your wrist is now a heart lamp. Touch it to send a heart, or send a ready-made note. The glance stays free.

Also new
• A heart goes straight from the heart lamp; the separate Pulse button is gone. Your partner's phone reads "<Name> is thinking of you."
• An unopened letter now waits for you on a sealed envelope until you open it.
• Sheets close with an X.
• Fixes and polish throughout.

## Notes for the owner

- **1.1 (16), 2026-11-25:** What's New and the description now say sending hearts and notes from Apple Watch is Pro and the Watch's heart is the heart lamp (the Watch change shipped after build 15); the glance stays free.
- **1.1 changes (2026-11-25):** the five new Pro features above; Free and Pro lines follow `PLAN_ROWS` (the Free "Text and Pulse" row
  there still says Pulse, which no longer exists as a button: the app's plan table wording is the owner's to change); the widget
  count is nine; the Pulse button was removed, so the listing now says "heart lamp" where it said "one-tap thinking of you".
- **Screenshots:** the iPhone, iPad and Duo sets are still ten slides each; slides 02, 04, 06, 07 and 08 carry the 1.1 features
  (README: "The ten slides"). Pro features may appear; nothing says a feature is free.
- **Check before submitting:** the Watch app is in the build only with `npm run release:ios` after the Watch App IDs are
  registered (without them, remove the Apple Watch paragraph and line); the widgets need their App Group on the App ID; the
  Terms, Privacy and Support pages must be live at those addresses.
- Free and Pro lines follow `PLAN_ROWS` (2026-11-24). The App Store doesn't allow prices in the description; the app shows them.
- Not claimed on purpose: end-to-end encryption (EverUs isn't, the server keeps answers hidden until both reply), that Evy is
  a counsellor, or that anything is free forever.

## App Review Information

Sign-in required: **No** (EverUs has no accounts; leave the demo account fields empty).

Notes (4000 max):

EverUs is a private relationship app for two people who are already together. There is no sign-in, email or password: each phone gets an anonymous identity, and two partners connect by scanning each other's QR code.

HOW TO REVIEW WITH ONE DEVICE
**[OWNER: Demo data is now a development-build-only switch, so a store build has NO demo mode; decide on a demo account, a recording or this text.]**
The app works on one device before connecting: onboarding asks only for a first name and every other step can be skipped. Alone, a reviewer can add memories, milestones, plans, the journal and the daily question, and try the heart lamp. Sending notes, a lamp reaching a phone, the shared calendar and shared recaps need two devices, which can connect with the QR code (below). EverUs Pro features open after a sandbox purchase on the paywall.

CONNECTING TWO DEVICES (optional)
On one device: Us tab > Connect with your partner, and show the code. On the second device: the same row, and scan it; then confirm on both. A code works once, for 10 minutes. Each person sees exactly what will be shared before confirming. Only two people can be in a couple.

NEW IN 1.1 (all EverUs Pro)
Heart lamp styles (the lamp button on Home > Style), envelope seals and paper (New note > Envelope), Year in Love (Us tab > Our space), the memory map (Our Story > map-pin button; Apple Maps, no location permission) and the visit planner (Us tab > Long distance, once We're apart is on).

IN-APP PURCHASES
EverUs Pro is an auto-renewable subscription (monthly and yearly, one subscription group) bought in the app's own paywall (Settings > Upgrade to EverUs Pro, or any locked feature). Restore Purchases is on the paywall.

AI (ASK EVY)
Evy is an AI companion (Google Gemini, called from our own server; the key is never in the app). Without Pro a person can send 3 messages in all; Pro has unlimited chat under fair use. Evy only discusses the couple's relationship, declines other topics, never claims to be a therapist, and gives safety resources if someone describes being hurt. Every chat shows that she is an AI, can be wrong, and that messages go to a third-party AI service. The private journal is never sent to her unless the person attaches an entry. Evy needs a connection.

ANALYTICS AND CRASH REPORTS
**[OWNER TO CONFIRM against the Privacy Policy and the App Privacy answers.]** EverUs collects anonymous usage analytics (PostHog: which screens and features are used; no names, notes, photos, journal or mood; no session replay) and crash reports (Sentry), tied to an anonymous identifier, not used for tracking. Analytics are off for phones whose region is the EU, EEA, UK or Switzerland. Development builds send nothing.

PRIVACY AND DATA
Content is shared only between the two partners of a couple; there is no public content, feed, profile or messaging with strangers. Data lives on the phone first and syncs between the partners through our server (encrypted in transit and at rest). The journal, mood tracker and Evy chats stay on the device. Settings > Your data > Delete everything wipes this phone and the shared copy on our server (the partner's phone keeps its own copy as an archive); Unlink disconnects the partners.

PERMISSIONS (each asked only when used)
Camera: scan the partner's QR code and take photos. Photos: add photos and videos to memories and notes. Microphone: voice notes and videos. Calendar and Reminders: add a planned date to your calendar. Face ID: optional lock on the private journal. Notifications: reminders and the partner's notes.

OTHER
Universal app (iPhone and iPad). The Apple Watch app shows days together, upcoming dates and the next visit; with EverUs Pro its heart lamp sends a heart and it sends ready-made notes through the paired iPhone (the glance is free). Widgets: nine; Days together is free, the rest (including Next visit) are Pro. Automatic iCloud backup is free.

Contact: support@fordytechsolutions.com

## Subscriptions (App Store Connect > Subscriptions > localization, English)

Subscription group display name: **EverUs Pro**

| Product | Display name (30 max) | Description (45 max) |
|---|---|---|
| `monthly` | EverUs Pro Monthly | Every Pro feature for both of you, monthly (42) |
| `yearly` | EverUs Pro Yearly | Every Pro feature for both of you, all year (43) |

Images: `subscription/everus-pro-monthly-1024.png`, `subscription/everus-pro-yearly-1024.png`.
