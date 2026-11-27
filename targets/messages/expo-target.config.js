/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  // EverUs in iMessage (owner, 2026-11-24: "add iMessage support"): a Messages app with Evy's stickers and heart cards. The plugin's
  // `imessage` type hard-codes the principal class `StickerBrowserViewController`, so MessagesViewController.swift is
  // exposed to Objective-C under that name.
  type: 'imessage',
  name: 'EverUsMessages',
  displayName: 'EverUs',
  // Appended to the iPhone app's id: com.fordytechsolutions.everus.messages (register it as an App ID before a release build).
  bundleIdentifier: '.messages',
  deploymentTarget: '17.0',
  frameworks: ['Messages', 'SwiftUI'],
};
