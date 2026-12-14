import { Directive, ElementRef, effect, inject, input } from '@angular/core';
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

/**
 * Base for the raw native elements used in templates (`<svg>`, `<circle>`): they are
 * runtime-registered views (registerViewName), not Angular components, so ngc rejects their
 * bindings with NG8002 unless a directive matches the element. The directive declares the native
 * props as typed signal inputs and forwards them into the element's own props (one effect), as
 * the renderer would without a directive — the engine and the test renderer see the same values.
 */
abstract class NativeElementDirective {
  private readonly el = inject(ElementRef);

  /** Write the prop on the element itself, where the engine reads it. */
  protected setProp(name: string, value: unknown): void {
    const node = this.el.nativeElement as { props?: Record<string, unknown> };
    node.props = { ...node.props, [name]: value };
  }
}

/** AOT typing for the raw `<svg>` element — see `NativeElementDirective`. */
@Directive({ selector: 'svg' })
export class SvgElementDirective extends NativeElementDirective {
  readonly width = input<number>();
  readonly height = input<number>();
  readonly minX = input<number>();
  readonly minY = input<number>();
  readonly vbWidth = input<number>();
  readonly vbHeight = input<number>();
  readonly align = input<string>();
  readonly meetOrSlice = input<number>();
  readonly testID = input<string>();

  constructor() {
    super();
    effect(() => {
      this.setProp('width', this.width());
      this.setProp('height', this.height());
      this.setProp('minX', this.minX());
      this.setProp('minY', this.minY());
      this.setProp('vbWidth', this.vbWidth());
      this.setProp('vbHeight', this.vbHeight());
      this.setProp('align', this.align());
      this.setProp('meetOrSlice', this.meetOrSlice());
      this.setProp('testID', this.testID());
    });
  }
}

/** AOT typing for the raw `<circle>` element — see `NativeElementDirective`. */
@Directive({ selector: 'circle' })
export class CircleElementDirective extends NativeElementDirective {
  readonly cx = input<number | string>();
  readonly cy = input<number | string>();
  readonly r = input<number>();
  readonly fill = input<string>();
  readonly stroke = input<string>();
  readonly strokeWidth = input<number>();
  readonly strokeDasharray = input<string>();
  readonly strokeDashoffset = input<number>();
  readonly testID = input<string>();

  constructor() {
    super();
    effect(() => {
      this.setProp('cx', this.cx());
      this.setProp('cy', this.cy());
      this.setProp('r', this.r());
      this.setProp('fill', this.fill());
      this.setProp('stroke', this.stroke());
      this.setProp('strokeWidth', this.strokeWidth());
      this.setProp('strokeDasharray', this.strokeDasharray());
      this.setProp('strokeDashoffset', this.strokeDashoffset());
      this.setProp('testID', this.testID());
    });
  }
}
