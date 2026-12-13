import { registerViewName } from '@ng-native/fabric';

/**
 * Registers react-native-svg's element names to their Fabric view names, so ng-native
 * templates can use `<svg>` / `<circle>` / `<g>` directly (they commit as RNSVG views).
 * Call once at startup (main.ts). The native module itself is loaded by the side-effect
 * `import 'react-native-svg'` in main.ts — without it the view managers never register
 * and Fabric fails with "Can't find ViewManager".
 */
export function registerSvgViews(): void {
  // react-native-svg registers its Fabric view managers under these exact names (see
  // src/fabric/AndroidSvgViewNativeComponent.ts / IOSSvgViewNativeComponent.ts): Android's
  // root view is RNSVGSvgViewAndroid, iOS's is RNSVGSvgView; child views keep the plain
  // RNSVG… names on both platforms.
  registerViewName('svg', { ios: 'RNSVGSvgView', android: 'RNSVGSvgViewAndroid' });
  registerViewName('circle', { ios: 'RNSVGCircle', android: 'RNSVGCircle' });
  registerViewName('g', { ios: 'RNSVGGroup', android: 'RNSVGGroup' });
}
