# App Review notes (Guideline 2.1, Information Needed)

App Review asked for this on 2026-11-24 (new app submission, EverUs 1.0.0). Part 1 goes into App
Store Connect → the version → **App Review Information → Notes** (limit 4,000 characters; the block
is under it once the brackets are filled). Part 2 is the recording to make before resubmitting. Keep
this file current when a flow, a service or a Pro feature changes, so the next submission reuses it.

Fill in before pasting: `[RECORDING LINK]`, `[DEVICE]`, `[iOS VERSION]`. Leave **Sign-in required**
unticked: EverUs has no accounts.

## Part 1: paste into Notes

```
SCREEN RECORDING
[RECORDING LINK]
Recorded on [DEVICE], iOS [iOS VERSION], from app launch: onboarding, linking two phones by QR code, adding a memory, the daily question, a love note, Ask Evy, buying EverUs Pro (sandbox), Pro features, unlinking and deleting all data.

1. PURPOSE AND AUDIENCE
EverUs is a private companion for couples who are already together. It keeps their shared story (memories, milestones, photos), helps them stay close day to day (a daily question both answer before seeing each other's reply, love notes, date plans, time capsules, budgets) and offers Evy, an optional AI companion for relationship ideas. Content is shared only between the two partners.

2. SETUP
There are no accounts and no login. Each phone gets an anonymous identity, and two partners link by one scanning the other's QR code in person (Connect on the Us tab, or during onboarding).
Every feature can be used on one phone before linking: answers, notes, check-ins and memories are saved and reach the partner once the phones connect. Seeing them arrive on the partner's phone needs a second iPhone; the recording shows it.
Main areas: Home (days together, shortcuts), Our Story (memories, milestones, albums), Connect (daily question, quizzes, check-ins), Plans (date ideas, calendar, budgets) and Us (partner, profile, settings). No sample files are needed.

3. PAID FEATURES
EverUs Pro is an auto-renewable subscription (monthly or yearly) bought with Apple In-App Purchase. The paywall opens from any locked item and from the top of Settings. One subscription unlocks Pro on both linked phones. Pro adds unlimited memories and milestones, videos, albums, the scrapbook PDF, quizzes, check-ins, time capsules, Open-When letters, notes with photos and voice, the shared calendar and trip planning, more themes and widgets, backup files and unlimited Ask Evy (Free gets 3 messages).

4. ACCOUNTS AND USER CONTENT
No account registration, so there is no account to delete. Settings > Your data > Delete everything erases all EverUs data on the phone and the shared server copy.
Content is never public: it is seen only by the one partner the user linked with in person by QR code (one partner per couple). To block, Us > Partner > Unlink immediately ends the connection, stops anything more arriving and deletes the shared copy. Problems can be reported at https://everus.fordytechsolutions.com/support.
Evy's replies are private to the couple. Her instructions forbid posing as a therapist, put safety first if abuse is mentioned, and point anyone in danger to emergency services or a crisis line.

5. EXTERNAL SERVICES
- Apple In-App Purchase, managed with RevenueCat
- Supabase: anonymous identity, private sync between the two linked phones, photo storage
- Google Gemini API: Ask Evy, called only from our own server (Expo EAS Hosting); messages are not stored by us
- Expo Push Service (Apple Push Notification service): partner notifications
- Apple iCloud: automatic backup to the user's own iCloud
- Apple's geocoder: place names for a photo's location
No analytics, advertising or crash-reporting SDKs.

6. REGIONAL DIFFERENCES
EverUs works the same in every region. The only difference is the default currency for budgets, taken from the phone's region (changeable in the app). English only.

7. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Not a regulated industry: no payments between users, no financial, medical or counseling service (budgets only record the couple's own amounts). Demo photos are from Unsplash under the Unsplash License (credited in the app's files). The mascot, icon and artwork are our own; fonts (Inter, Playfair Display) are under the SIL Open Font License.
```

## Part 2: the screen recording

Apple wants it on a **physical iPhone on the latest iOS**, starting **at app launch**. Use the build
under review (TestFlight) and a **sandbox Apple ID** (Settings → Developer → Sandbox Apple Account) so
the purchase costs nothing. A **second iPhone** with the same build plays the partner; film the main
one with the iPhone's Screen Recording (Control Center). 4 to 6 minutes is fine; no editing needed.
Upload it where the link opens without a sign-in (unlisted YouTube, or a Google Drive / iCloud link
set to "anyone with the link").

Shot list, in this order:

1. Delete the app, reinstall from TestFlight, start recording, launch EverUs.
2. **Onboarding** through to "Is your partner with you?" → link: show the QR code and scan it with
   the second phone (or scan the second phone's code), land on Home as a linked couple.
3. **Our Story**: add a memory with a photo; show it arrive on the second phone if it's in frame.
4. **Connect**: answer today's question (the reply stays hidden until the partner answers).
5. **Write a love note** and send it.
6. **Ask Evy** (Home shortcut): one message and her reply (shows the free messages left).
7. **Paid content**: tap a locked item (for example Albums or a time capsule) → paywall → subscribe
   with the sandbox account → the Pro celebration → open the unlocked feature.
8. Settings: the plan row at the top → Manage subscription.
9. **Blocking**: Us → Partner → **Unlink** → confirm (the partner can no longer send anything).
10. **Deletion**: Settings → Your data → **Delete everything** → confirm, and show that the data is
    gone.

## Before resubmitting, check

- The hosted routes (`api/couple`, `api/companion`) are deployed and the SQL migrations pasted, or
  linking, push and Ask Evy fail on the reviewer's phone (CLAUDE.md "Owner steps before a release").
- Demo data and Replay the welcome are development-build only (Settings → Developer, 2026-11-24),
  so the reviewer has no sample couple: the recording must show two linked phones.
- The support page opens: https://everus.fordytechsolutions.com/support.
- The In-App Purchase products are submitted with the build (Guideline 3.1.1 in Apple's message).
