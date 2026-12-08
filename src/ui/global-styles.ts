import { Component } from '@angular/core';

/**
 * Never rendered: a carrier class for the application-level sheet. The build compiles its
 * styleUrls (src/theme.css — the `:root` design tokens, dark scheme included) onto the class as
 * `ɵnativeStyles`, and `styleSheetOf(GlobalStyles)` in main.ts reads that sheet back to hand it to
 * `mount()` as `globalStyles`, the one sheet allowed to match any node — which is where `:root`
 * tokens live. A plain `import theme from './theme.css'` does not work: Metro compiles a
 * standalone .css file to an empty module on native.
 */
@Component({
  selector: 'app-global-styles',
  template: '',
  styleUrls: ['../theme.css'],
})
export class GlobalStyles {}
