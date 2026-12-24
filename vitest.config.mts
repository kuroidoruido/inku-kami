import { deviceTests } from '@ng-native/testing/device/vitest';
import { ngNative } from '@ng-native/testing/vitest';
import { defineConfig } from 'vitest/config';

// Two projects. `node` compiles Angular for the tests the way Metro compiles it for the app and
// runs them in Node against a fake of the native side: no emulator, no device. `android`
// runs the `*.device.ts` files inside the running app on an emulator, starting Metro, the build
// and the app themselves. `npm test` runs `node` alone.
export default defineConfig({
  test: {
    projects: [{ plugins: [ngNative()], test: { name: 'node' } }, { plugins: [deviceTests({ platform: 'android' })] }],
    // Vitest reads coverage options at the root only. They activate solely with --coverage
    // (`npm run test:coverage`, node project) and report on src/ minus tests and generated code.
    coverage: {
      provider: 'v8',
      reporter: ['json-summary', 'text', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/generated/**'],
    },
  },
});
