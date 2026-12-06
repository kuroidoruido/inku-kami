import { ngNative } from '@ng-native/testing/vitest';
import { deviceTests } from '@ng-native/testing/device/vitest';
import { defineConfig } from 'vitest/config';

// Two projects. `node` compiles Angular for the tests the way Metro compiles it for the app and
// runs them in Node against a fake of the native side: no emulator, no device. `android`
// runs the `*.device.ts` files inside the running app on an emulator, starting Metro, the build
// and the app themselves. `npm test` runs `node` alone.
export default defineConfig({
  test: {
    projects: [
      { plugins: [ngNative()], test: { name: 'node' } },
      { plugins: [deviceTests({ platform: 'android' })] },
    ],
  },
});
