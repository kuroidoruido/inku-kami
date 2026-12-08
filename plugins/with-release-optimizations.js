// Local Expo config plugin: shrink the release APK for ARM smartphones.
// Measured on this project (release build): 80.4 MB -> 16.1 MB.
//  - reactNativeArchitectures=arm64-v8a: package only the arm64 native libs
//    (lib/*.so are ~70 MB across 4 ABIs uncompressed; arm64 covers modern phones).
//    NOTE: x86/x86_64 are dropped, so an x86_64 emulator can no longer install the app.
//  - expo.useLegacyPackaging=true: store the .so compressed in the APK
//    (extractNativeLibs=true) — the download shrinks, the installed size does not.
const { withGradleProperties } = require('@expo/config-plugins');

function upsertProperty(modResults, key, value) {
  const found = modResults.find((p) => p.type === 'property' && p.key === key);
  if (found) found.value = value;
  else modResults.push({ type: 'property', key, value });
  return modResults;
}

module.exports = function withReleaseOptimizations(config) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = upsertProperty(cfg.modResults, 'reactNativeArchitectures', 'arm64-v8a');
    cfg.modResults = upsertProperty(cfg.modResults, 'expo.useLegacyPackaging', 'true');
    return cfg;
  });
};
