/**
 * app.json stays the source of truth (the release scripts edit it). This only adds native Apple targets, through
 * @bacons/apple-targets, when a flag is set at prebuild:
 *
 *   EVERUS_WATCH=1 npx expo prebuild --platform ios                      the Apple Watch app and its complication
 *   EVERUS_WATCH=1 EVERUS_MESSAGES=1 npx expo prebuild --platform ios    plus EverUs in iMessage
 *
 * `release:ios` runs `expo prebuild --clean`, and each target needs its own App ID in the Apple Developer account
 * (<bundle id>.watchkitapp and .watchkitapp.widget, both with the App Group; <bundle id>.messages), so a flag left
 * unset leaves that target out of the build. The plugin takes every folder under targets/ unless told which: the
 * iMessage app (targets/messages) is only matched when EVERUS_MESSAGES=1 (and the Watch folders only when EVERUS_WATCH=1).
 */
module.exports = ({ config }) => {
  const watch = process.env.EVERUS_WATCH === '1';
  const messages = process.env.EVERUS_MESSAGES === '1';
  if (!watch && !messages) return config;
  // Which folders under targets/: all of them, all but the iMessage app, or only the iMessage app. (A brace list of names looked the
  // same as the first two but changed the order the targets were made in: the Watch complication ended up embedded in the phone app
  // and the archive failed to export. A glob over every folder keeps the order the Watch app needs.)
  const match = watch && messages ? '*' : watch ? '!(messages)' : 'messages';
  // The iMessage app's sized icons need one build setting the targets plugin doesn't write (./plugins/with-messages-icon-role.js).
  const extra = messages ? ['./plugins/with-messages-icon-role.js'] : [];
  return { ...config, plugins: [...(config.plugins ?? []), ['@bacons/apple-targets', { match }], ...extra] };
};
