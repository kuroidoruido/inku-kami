import { Component, computed, inject, signal } from '@angular/core';
import { SafeAreaView, Text, View } from '@ng-native/components';
import { ConnectionService } from '../services/connection.service.ts';
import { GitService } from '../services/git.service.ts';
import { greetingAt } from '../services/greeting.ts';

/** Home screen: for now only the greeting; PAL lists come later (docs/navigation.md §2.4). */
@Component({
  imports: [SafeAreaView, Text, View],
  selector: 'app-home',
  template: `
    <safe-area-view class="screen">
      <view class="body">
        <text class="greeting">{{ line() }}</text>
      </view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f5f5f7; }
    .body { flex: 1; justify-content: center; padding: 24px; }
    .greeting { font-size: 28px; font-weight: 700; color: #101014; text-align: center; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #101014; }
      .greeting { color: #ffffff; }
    }
  `,
})
export class HomeComponent {
  private readonly git = inject(GitService);
  private readonly connection = inject(ConnectionService);

  private readonly username = signal('');

  /** French typography: narrow no-break space before "!". */
  protected readonly line = computed(() => {
    const name = this.username();
    return `${greetingAt(new Date())}, ${name} !`;
  });

  async ngOnInit(): Promise<void> {
    this.username.set((await this.git.readUsername()) ?? (await this.connection.get())?.repoUsername ?? '');
  }
}
