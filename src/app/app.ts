import { Component, inject, signal } from '@angular/core';
import { Image, Pressable, SafeAreaProvider, SafeAreaView, Text, View } from '@ng-native/components';
import { StatusBar } from '@ng-native/device';

/**
 * Element names are lowercase, and that is load-bearing rather than style: an uppercase name such
 * as <View> matches no component's selector, and the Metro transform fails the build on it.
 */
@Component({
  imports: [Image, Pressable, SafeAreaProvider, SafeAreaView, Text, View],
  selector: 'app-root',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="body">
          <image class="logo logo-light" [source]="logoBlack" alt="Inku Kami logo" resizeMode="contain" />
          <image class="logo logo-dark" [source]="logoWhite" alt="Inku Kami logo" resizeMode="contain" />
          <text class="title">Angular, natively</text>
          <text class="hint">Real native views. React is never in the render path.</text>

          <pressable accessibilityRole="button" class="button" (press)="count.set(count() + 1)">
            <text class="label">Tapped {{ count() }} times</text>
          </pressable>
        </view>
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: #f5f5f7;
    }
    .body {
      flex: 1;
      justify-content: center;
      gap: 12px;
      padding: 24px;
    }
    .logo {
      width: 180px;
      height: 130px;
      align-self: center;
    }
    .logo-dark {
      display: none;
    }
    .title {
      color: #101014;
      font-size: 28px;
      font-weight: 700;
      text-align: center;
    }
    .hint {
      color: #5f5f6b;
      font-size: 15px;
    }
    .button {
      align-items: center;
      margin-top: 8px;
      padding: 14px;
      border-radius: 10px;
      background-color: #3b6ef5;
    }
    .label {
      color: #ffffff;
      font-size: 16px;
      font-weight: 600;
    }
    @media (prefers-color-scheme: dark) {
      .screen {
        background-color: #101014;
      }
      .logo-light {
        display: none;
      }
      .logo-dark {
        display: flex;
      }
      .title {
        color: #ffffff;
      }
      .hint {
        color: #8b8b96;
      }
    }
  `,
})
export class App {
  protected readonly count = signal(0);
  protected readonly logoBlack = require('../../assets/logo_black.png');
  protected readonly logoWhite = require('../../assets/logo_white.png');

  constructor() {
    // Dark status bar icons in light mode and light ones in dark mode. Unclaimed, Android keeps
    // light icons whatever the scheme.
    inject(StatusBar).set({ style: 'auto' });
  }
}
