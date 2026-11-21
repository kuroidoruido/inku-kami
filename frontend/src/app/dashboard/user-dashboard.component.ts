import { Component, computed, effect, inject, signal } from "@angular/core";
import { NavigationEnd, Router, RouterLink } from "@angular/router";
import { AuthService } from "../auth.service";
import { Book, BooksService, ReadingState } from "./books.service";

/** Filtre d'affichage de la pile. */
type StackFilter = "all" | "pending" | "done";

const STATE_LABELS: Record<ReadingState, string> = {
  "to-read": "À lire",
  reading: "En cours",
  done: "Terminé",
  "not-done": "Abandonné",
};

const STATE_CLASSES: Record<ReadingState, string> = {
  "to-read": "state--to-read",
  reading: "state--reading",
  done: "state--done",
  "not-done": "state--not-done",
};

@Component({
  selector: "app-user-dashboard",
  imports: [RouterLink],
  host: { class: "self" },
  styles: [
    `
      :host {
        display: block;
        max-width: 480px;
        margin: 0 auto;
        padding: 0 0 48px;
      }

      .hello {
        text-align: center;
        font-size: 12px;
        color: var(--color-soft);
        margin-top: 4px;
      }

      .hello b {
        color: var(--color-ink);
        font-weight: 600;
      }

      .status-filter {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        margin: 12px 14px 0;
      }

      .status-filter button {
        display: inline-flex;
        align-items: center;
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 0.4px;
        white-space: nowrap;
        padding: 3px 9px;
        border-radius: var(--radius-pill);
        border: 1px solid currentColor;
        color: var(--color-soft);
        background: transparent;
        cursor: pointer;
      }

      .status-filter button.sel {
        background: var(--color-ink);
        color: var(--color-bg);
        border-color: var(--color-ink);
      }

      .shelf {
        padding: 10px 14px;
      }

      .book {
        display: flex;
        flex-direction: column;
        gap: 7px;
        background: var(--color-card);
        border: 1px solid var(--color-line);
        border-radius: var(--radius-card);
        padding: 10px 12px;
        margin-bottom: 10px;
        box-shadow: 1px 2px 0 var(--color-shad);
        text-decoration: none;
        color: inherit;
      }

      .book h4 {
        font-size: 12.5px;
        font-weight: 600;
      }

      .book .foot {
        display: flex;
        gap: 5px;
        margin-top: 0;
        align-items: center;
        flex-wrap: wrap;
      }

      .chip {
        display: inline-flex;
        align-items: center;
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 0.4px;
        white-space: nowrap;
        padding: 3px 9px;
        border-radius: var(--radius-pill);
        border: 1px solid currentColor;
        color: var(--color-soft);
      }

      .chip--state {
        color: var(--color-on);
        border: none;
        padding: 2.5px 9px;
      }

      .chip--state.state--reading {
        background: var(--color-indigo);
      }

      .chip--state.state--to-read {
        background: var(--color-gold);
      }

      .chip--state.state--done {
        background: var(--color-the);
      }

      .chip--state.state--not-done {
        background: var(--color-grey);
      }

      .chip--source {
        color: var(--color-prune);
        border-style: dashed;
      }

      .fab {
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 21;
        padding: 9px 16px;
        font-family: var(--font-sans);
        font-size: 11px;
        color: var(--color-on);
        background: var(--color-ink);
        border-radius: var(--radius-pill);
        text-decoration: none;
        box-shadow: 1px 2px 0 var(--color-shad);
      }

      @media (max-width: 767px) {
        .fab {
          bottom: 76px;
        }
      }

      @media (min-width: 768px) {
        :host {
          max-width: 640px;
        }

        .hello {
          font-size: 13px;
        }

        .book h4 {
          font-size: 14px;
        }
      }
    `,
  ],
  template: `
    <div class="hello">Bonsoir {{ auth.username() }}, <b>{{ pendingCount() }} {{ pendingCount() === 1 ? "livre" : "livres" }} dans ta pile</b></div>

    <div class="status-filter">
      <button
        type="button"
        [class]="filter() === 'all' ? 'sel' : ''"
        (click)="filter.set('all')"
      >
        Tous · {{ allCount() }}
      </button>
      <button
        type="button"
        [class]="filter() === 'pending' ? 'sel' : ''"
        (click)="filter.set('pending')"
      >
        À lire · {{ pendingCount() }}
      </button>
      <button
        type="button"
        [class]="filter() === 'done' ? 'sel' : ''"
        (click)="filter.set('done')"
      >
        Terminés · {{ doneCount() }}
      </button>
    </div>

    <div class="shelf">
      @for (book of displayed(); track book.id) {
        <a class="book" [attr.data-priority]="book.priority" href="#">
          <h4>{{ book.label }}</h4>
          <div class="foot">
            <span
              [class]="'chip chip--state ' + stateClass(book.state)"
              >{{ stateLabel(book.state) }}</span
            >
            @for (author of book.authors; track author) {
              <span class="chip chip--author">{{ author }}</span>
            }
            @if (book.source !== null) {
              <span class="chip chip--source">{{ book.source }}</span>
            }
          </div>
        </a>
      }
    </div>

    <a class="fab" routerLink="/user/book/add">Ajouter un livre</a>
  `,
})
export class UserDashboardComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly booksService = inject(BooksService);

  /** Filtre d'etat selectionne, `pending` par defaut. */
  readonly filter = signal<StackFilter>("pending");

  /** Livres a lire ou en cours, tries par priorite croissante. */
  readonly pendingBooks = computed(() =>
    sortByPriority(
      this.booksService.books().filter(isPending),
    ),
  );

  /** Livres termines ou abandonnes, tries par priorite croissante. */
  readonly doneBooks = computed(() =>
    sortByPriority(this.booksService.books().filter(isDone)),
  );

  readonly allCount = computed(() => this.booksService.books().length);
  readonly pendingCount = computed(() => this.pendingBooks().length);
  readonly doneCount = computed(() => this.doneBooks().length);

  /** Livres affiches selon le filtre selectionne. */
  readonly displayed = computed<readonly Book[]>(() => {
    switch (this.filter()) {
      case "all":
        return sortByPriority(this.booksService.books());
      case "done":
        return this.doneBooks();
      default:
        return this.pendingBooks();
    }
  });

  constructor() {
    this.syncFromUrl(this.router.url);
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.syncFromUrl(event.urlAfterRedirects);
      }
    });

    effect(() => {
      const username = this.auth.username();
      if (username === null || this.auth.accessToken() === null) {
        void this.router.navigate(["/login"]);
        return;
      }
      this.booksService.load(username);
    });
  }

  private syncFromUrl(url: string): void {
    switch (this.router.parseUrl(url).queryParams["state"]) {
      case "to-read":
      case "reading":
        this.filter.set("pending");
        break;
      case "done":
      case "not-done":
        this.filter.set("done");
        break;
      case "all":
        this.filter.set("all");
        break;
    }
  }

  stateLabel(state: ReadingState): string {
    return STATE_LABELS[state];
  }

  stateClass(state: ReadingState): string {
    return STATE_CLASSES[state];
  }
}

function isPending(book: Book): boolean {
  return book.state === "reading" || book.state === "to-read";
}

function isDone(book: Book): boolean {
  return book.state === "done" || book.state === "not-done";
}

function sortByPriority(books: readonly Book[]): Book[] {
  return [...books].sort((a, b) => a.priority - b.priority);
}
