// Learn more https://docs.expo.dev/guides/customizing-metro
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

// Expo's default Metro config, plus the debug IDs Sentry uses to match errors to source maps.
const config = getSentryExpoConfig(__dirname);

// The web export (`expo export --platform web`) is how the API routes are built for EAS Hosting, and it bundles the
// app's web entry too: expo-sqlite on web is SQLite as WebAssembly, so Metro has to treat .wasm as an asset.
config.resolver.assetExts.push('wasm');

module.exports = config;
