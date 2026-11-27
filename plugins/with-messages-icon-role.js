const fs = require('fs');
const { IOSConfig, withFinalizedMod } = require('expo/config-plugins');

/**
 * The iMessage app's sized icons (60x45, 67x50, 74x55, 27x20, 32x24...) come from the stickers icon set in Assets.xcassets, which
 * Xcode's asset compiler only reads when the target says its role is `extension`
 * (`ASSETCATALOG_COMPILER_TARGET_STICKERS_ICON_ROLE`). @bacons/apple-targets doesn't set it for its `imessage` type, and the asset
 * catalog then fails with "did not have any applicable content". The large App Store icon comes from the second catalog,
 * Stickers.xcstickers, which Xcode compiles separately (that step also writes `MSMessagesExtensionStoreIconName`). This adds the
 * setting to the Debug and Release settings of the iMessage target (bundle id ending in `.messages`) once everything else has
 * written the project (a finalized mod runs last). Safe to run again.
 */
module.exports = (config) =>
  withFinalizedMod(config, [
    'ios',
    async (finalConfig) => {
      const file = IOSConfig.Paths.getPBXProjectPath(finalConfig.modRequest.projectRoot);
      const text = fs.readFileSync(file, 'utf8');
      const setting = 'ASSETCATALOG_COMPILER_TARGET_STICKERS_ICON_ROLE = extension;';
      // Each build configuration of the target: the line naming its bundle id gets the new setting right after it.
      const patched = text.replace(/^(\s*)(PRODUCT_BUNDLE_IDENTIFIER = "?[\w.-]+\.messages"?;)\n(?!\s*ASSETCATALOG_COMPILER_TARGET_STICKERS_ICON_ROLE)/gm, `$1$2\n$1${setting}\n`);
      if (patched !== text) fs.writeFileSync(file, patched);
      return finalConfig;
    },
  ]);
