// Local Expo config plugin: Gradle names the RELEASE APK itself, inku-kami-vX.Y.Z.apk,
// from versionName — which CI sets from the git tag on tag pushes (v1.2.3 → 1.2.3) and
// which comes from app.json's version otherwise. Release only: the debug APK keeps Gradle's
// app-debug.apk, which the on-device test runner (@ng-native/testing device) looks up.
// The block is injected into the GENERATED android/app/build.gradle at `expo prebuild` time
// (a second top-level android {} block merges with the template's), so no post-prebuild
// patching is needed.
const { withAppBuildGradle } = require('@expo/config-plugins');

const BLOCK = [
  '',
  'android {',
  '    applicationVariants.all { variant ->',
  "        if (variant.buildType.name == 'release') {",
  '            variant.outputs.all {',
  // biome-ignore lint/suspicious/noTemplateCurlyInString: this is Gradle code, the placeholder is Groovy's
  '                outputFileName = "inku-kami-v${variant.versionName}.apk"',
  '            }',
  '        }',
  '    }',
  '}',
  '',
].join('\n');

module.exports = function withApkName(config) {
  return withAppBuildGradle(config, (cfg) => {
    // In SDK 58 the appBuildGradle base mod hands over { path, contents, language }, not a raw
    // string (Paths.getFileInfo); tolerate both shapes.
    const asString = typeof cfg.modResults === 'string';
    const results = asString ? cfg.modResults : cfg.modResults.contents;
    if (!results.includes('outputFileName = "inku-kami-v')) {
      const updated = results + BLOCK;
      cfg.modResults = asString ? updated : { ...cfg.modResults, contents: updated };
    }
    return cfg;
  });
};
