import { Component, computed, effect, inject, signal } from "@angular/core";
import { Router } from "@angular/router";
import { AuthService } from "../auth.service";
import { BooksService, NewBook, ReadingState } from "./books.service";

function inputValue(event: Event): string {
  return (event.target as HTMLInputElement).value;
}

function today(): string {
  const date = new Date();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Page d'ajout d'un livre. */
@Component({
  selector: "app-book-add",
  styles: [
    `
      :host {
        display: block;
        max-width: 480px;
        margin: 0 auto;
        padding: 14px 0 24px;
      }

      h1 {
        margin: 0 18px;
        font-family: var(--font-serif);
        font-size: 14px;
        font-weight: 400;
        letter-spacing: 1px;
      }

      .form-grid {
        display: block;
      }

      .field {
        margin: 14px 18px 0;
      }

      .field > label:not(.radio),
      .control-label {
        display: block;
        margin: 0;
        font-family: var(--font-sans);
        font-weight: 700;
        font-size: 9px;
        letter-spacing: 2px;
        text-transform: uppercase;
        color: var(--color-vermillion);
      }

      .field.control {
        margin-top: 13px;
      }

      input[type='text'],
      input[type='date'] {
        display: block;
        width: 100%;
        margin-top: 5px;
        padding: 5px 2px;
        border: 0;
        border-bottom: 1.5px solid var(--color-line);
        background: transparent;
        font-family: var(--font-serif);
        font-size: 13px;
        color: var(--color-ink);
      }

      input::placeholder {
        color: var(--color-soft);
        opacity: 0.55;
      }

      input:focus {
        outline: none;
        border-bottom-color: var(--color-vermillion);
      }

      input[readonly] {
        color: var(--color-soft);
        font-style: italic;
      }

      .tag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin: 7px 4px 0 0;
        padding: 3px 9px;
        border: 1px solid var(--color-ink);
        border-radius: var(--radius-pill);
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 0.4px;
        color: var(--color-ink);
      }

      .tag button {
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
      }

      .tag button::after {
        content: '✕';
      }

      .author-row {
        display: flex;
        align-items: flex-end;
        gap: 7px;
      }

      .author-row input {
        margin-top: 5px;
      }

      .author-row button {
        margin-bottom: 5px;
        padding: 3px 9px;
        border: 1px dashed var(--color-vermillion);
        border-radius: var(--radius-pill);
        background: transparent;
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 0.4px;
        color: var(--color-vermillion);
        cursor: pointer;
      }

      .autocomplete {
        display: flex;
        flex-direction: column;
        margin: 6px 18px 0;
        border: 1px solid var(--color-line);
        border-radius: var(--radius-btn);
        background: var(--color-bg);
        overflow: hidden;
      }

      .autocomplete-entry {
        display: block;
        width: 100%;
        padding: 6px 10px;
        border: 0;
        border-bottom: 1px solid var(--color-hair);
        background: transparent;
        text-align: left;
        font-family: var(--font-sans);
        font-size: 10.5px;
        color: var(--color-ink);
        cursor: pointer;
      }

      .autocomplete-entry:last-child {
        border-bottom: 0;
      }

      .autocomplete-entry:hover {
        background: var(--color-card);
      }

      .autocomplete-entry:focus-visible,
      .radio:focus-within {
        outline: 2px solid var(--color-vermillion);
        outline-offset: 2px;
      }

      .pick {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        margin-top: 7px;
      }

      .radio {
        position: relative;
        display: inline-flex;
        align-items: center;
        padding: 3px 9px;
        border: 1px solid currentColor;
        border-radius: var(--radius-pill);
        background: transparent;
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 0.4px;
        white-space: nowrap;
        color: var(--color-soft);
        cursor: pointer;
      }

      .radio input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }

      .radio.sel {
        background: var(--color-ink);
        border-color: var(--color-ink);
        color: var(--color-bg);
      }

      .submit {
        display: block;
        width: calc(100% - 36px);
        margin: 18px 18px 24px;
        padding: 11px 16px;
        border: 0;
        border-radius: var(--radius-btn);
        background: var(--color-ink);
        color: var(--color-bg);
        box-shadow: 2px 3px 0 var(--color-shad);
        font-family: var(--font-sans);
        font-weight: 700;
        font-size: 12px;
        letter-spacing: 2px;
        text-transform: uppercase;
        cursor: pointer;
      }

      .submit:active {
        transform: translate(1px, 2px);
        box-shadow: 1px 1px 0 var(--color-shad);
      }

      @media (min-width: 768px) {
        :host {
          max-width: 640px;
          padding: 22px 18px 48px;
        }

        h1 {
          margin: 0 0 10px;
          font-size: 15px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0 28px;
          align-items: start;
        }

        .field,
        .pick,
        .autocomplete {
          margin-left: 0;
          margin-right: 0;
        }

        .field {
          margin-top: 12px;
        }

        .submit {
          width: 100%;
          max-width: 320px;
          margin: 22px 0 0;
        }
      }
    `,
  ],
  template: `
    <section aria-label="Formulaire d'ajout de livre">
      <h1>Ajouter un livre</h1>

      <div class="form-grid">
        <div class="col-a">
          <div class="field">
            <label for="add-title">Titre</label>
            <input
              id="add-title"
              type="text"
              [value]="title()"
              (input)="title.set(inputValue($event))"
            />
          </div>

          <div class="field">
            <label for="add-isbn">ISBN</label>
            <input
              id="add-isbn"
              type="text"
              [value]="isbn()"
              (input)="isbn.set(inputValue($event))"
            />
          </div>

          <div class="field control">
            <label for="add-author">Auteur·e·s</label>
            @for (author of authors(); track author) {
              <span class="tag">{{ author }}<button type="button" aria-label="Delete" (click)="removeAuthor(author)"></button></span>
            }
            <div class="author-row">
              <input
                id="add-author"
                type="text"
                autocomplete="off"
                [value]="authorDraft()"
                (input)="authorDraft.set(inputValue($event))"
                (keydown.enter)="addAuthor($event)"
              />
              <button type="button" aria-label="Add" (click)="addAuthor()">+</button>
            </div>
            @if (suggestions().length > 0) {
              <div class="autocomplete">
                @for (suggestion of suggestions(); track suggestion) {
                  <button
                    type="button"
                    class="autocomplete-entry"
                    (click)="pickAuthor(suggestion)"
                  >
                    {{ suggestion }}
                  </button>
                }
              </div>
            }
          </div>
        </div>

        <div class="col-b">
          <div class="field control">
            <span class="control-label">Catégorie</span>
            <div class="pick">
              <label class="radio" [class.sel]="category() === 'roman'">
                <input
                  type="radio"
                  name="category"
                  [checked]="category() === 'roman'"
                  (change)="category.set('roman')"
                />
                Roman
              </label>
            </div>
          </div>

          <div class="field control">
            <span class="control-label">Source</span>
            <div class="pick">
              <label class="radio" [class.sel]="source() === 'Ma bibliothèque'">
                <input
                  type="radio"
                  name="source"
                  [checked]="source() === 'Ma bibliothèque'"
                  (change)="source.set('Ma bibliothèque')"
                />
                Ma bibliothèque
              </label>
            </div>
          </div>

          <div class="field control">
            <span class="control-label">État</span>
            <div class="pick">
              <label class="radio" [class.sel]="state() === 'to-read'">
                <input
                  type="radio"
                  name="state"
                  [checked]="state() === 'to-read'"
                  (change)="state.set('to-read')"
                />
                À lire
              </label>
              <label class="radio" [class.sel]="state() === 'reading'">
                <input
                  type="radio"
                  name="state"
                  [checked]="state() === 'reading'"
                  (change)="state.set('reading')"
                />
                En cours
              </label>
              <label class="radio" [class.sel]="state() === 'done'">
                <input
                  type="radio"
                  name="state"
                  [checked]="state() === 'done'"
                  (change)="state.set('done')"
                />
                Terminé
              </label>
              <label class="radio" [class.sel]="state() === 'not-done'">
                <input
                  type="radio"
                  name="state"
                  [checked]="state() === 'not-done'"
                  (change)="state.set('not-done')"
                />
                Abandonné
              </label>
            </div>
          </div>

          <div class="field control">
            <span class="control-label">Achat</span>
            <div class="pick">
              <label class="radio" [class.sel]="buyingState() === 'new'">
                <input
                  type="radio"
                  name="buying-state"
                  [checked]="buyingState() === 'new'"
                  (change)="buyingState.set('new')"
                />
                Neuf
              </label>
              <label class="radio" [class.sel]="buyingState() === 'used'">
                <input
                  type="radio"
                  name="buying-state"
                  [checked]="buyingState() === 'used'"
                  (change)="buyingState.set('used')"
                />
                Occasion
              </label>
              <label class="radio" [class.sel]="ownership() === 'possessed'">
                <input
                  type="radio"
                  name="ownership"
                  [checked]="ownership() === 'possessed'"
                  (change)="ownership.set('possessed')"
                />
                Possédé
              </label>
              <label class="radio" [class.sel]="ownership() === 'sold'">
                <input
                  type="radio"
                  name="ownership"
                  [checked]="ownership() === 'sold'"
                  (change)="ownership.set('sold')"
                />
                Vendu
              </label>
              <label class="radio" [class.sel]="ownership() === 'given'">
                <input
                  type="radio"
                  name="ownership"
                  [checked]="ownership() === 'given'"
                  (change)="ownership.set('given')"
                />
                Donné
              </label>
            </div>
          </div>

          <div class="field control">
            <label for="add-bought">Acheté le</label>
            <input
              id="add-bought"
              type="date"
              [value]="boughtDate()"
              (input)="boughtDate.set(inputValue($event))"
              (change)="boughtDate.set(inputValue($event))"
            />
          </div>

          <div class="field control">
            <label for="add-added">Ajouté le</label>
            <input id="add-added" type="date" [value]="addedDate" readonly />
          </div>
        </div>
      </div>

      <button type="button" class="submit" (click)="save()">Poser sur la pile</button>
    </section>
  `,
})
export class BookAddComponent {
  private readonly booksService = inject(BooksService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly title = signal("");
  readonly isbn = signal("");
  readonly authorDraft = signal("");
  readonly authors = signal<string[]>([]);
  readonly category = signal("roman");
  readonly source = signal<string | null>("Ma bibliothèque");
  readonly state = signal<ReadingState>("to-read");
  readonly buyingState = signal("new");
  readonly ownership = signal("possessed");
  readonly boughtDate = signal("");
  readonly addedDate = today();

  constructor() {
    effect(() => {
      if (this.auth.username() === null || this.auth.accessToken() === null) {
        void this.router.navigate(["/login"]);
      }
    });
  }

  readonly knownAuthors = computed(() =>
    [...new Set(this.booksService.books().flatMap((book) => book.authors))].sort((a, b) =>
      a.localeCompare(b, "fr"),
    ),
  );

  readonly suggestions = computed(() => {
    const query = this.authorDraft().trim().toLocaleLowerCase("fr");
    if (query.length === 0) {
      return [];
    }
    return this.knownAuthors().filter((author) =>
      author.toLocaleLowerCase("fr").includes(query),
    );
  });

  inputValue(event: Event): string {
    return inputValue(event);
  }

  addAuthor(event?: Event): void {
    event?.preventDefault();
    const author = this.authorDraft().trim();
    if (author.length === 0) {
      return;
    }
    if (!this.authors().includes(author)) {
      this.authors.update((authors) => [...authors, author]);
    }
    this.authorDraft.set("");
  }

  pickAuthor(author: string): void {
    this.authorDraft.set(author);
  }

  removeAuthor(author: string): void {
    this.authors.update((authors) => authors.filter((value) => value !== author));
  }

  save(): void {
    const username = this.auth.username();
    if (username === null) {
      return;
    }

    const book: NewBook = {
      label: this.title(),
      isbn: this.isbn().trim() || null,
      authors: this.authors(),
      category: this.category(),
      source: this.source(),
      state: this.state(),
      buyingState: this.buyingState(),
      ownership: this.ownership(),
      boughtDate: this.boughtDate() || null,
      addedDate: this.addedDate,
    };

    this.booksService.add(username, book).subscribe(() => {
      void this.router.navigate(["/user/read-stack"], {
        queryParams: { state: "to-read" },
      });
    });
  }
}
