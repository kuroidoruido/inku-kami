import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { inject, Service, signal } from "@angular/core";
import { Observable, map } from "rxjs";
import { AuthService } from "../auth.service";

/** Etat de lecture d'un livre. */
export type ReadingState = "to-read" | "reading" | "done" | "not-done";

/** Livre d'un utilisateur, tel qu'expose par le backend. */
export interface Book {
  id: string;
  label: string;
  priority: number;
  state: ReadingState;
  authors: string[];
  source: string | null;
}

interface BooksResponse {
  books: Book[];
}

/** Donnees envoyees au backend pour ajouter un livre. */
export interface NewBook {
  label: string;
  isbn: string | null;
  authors: string[];
  category: string | null;
  source: string | null;
  state: ReadingState;
  buyingState: string | null;
  ownership: string | null;
  boughtDate: string | null;
  addedDate: string;
}

@Service()
export class BooksService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  /** Livres de l'utilisateur connecte. */
  readonly books = signal<Book[]>([]);

  /** Charge les livres d'un utilisateur depuis l'API. */
  load(username: string): void {
    const accessToken = this.auth.accessToken();
    if (accessToken === null) {
      this.books.set([]);
      return;
    }

    this.http
      .get<BooksResponse>(`/api/users/${encodeURIComponent(username)}/books`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      .subscribe({
        next: (response) => this.books.set(response.books),
        error: (error) => {
          this.books.set([]);
          if (
            error instanceof HttpErrorResponse &&
            error.status === 401
          ) {
            // Jeton expire ou invalide : la session est close, le
            // dashboard redirige vers le login via son effect.
            this.auth.logOut();
          }
        },
      });
  }

  /** Ajoute un livre pour l'utilisateur connecte et retourne la pile a jour. */
  add(username: string, book: NewBook): Observable<Book[]> {
    const accessToken = this.auth.accessToken();
    if (accessToken === null) {
      throw new Error("Utilisateur non connecte.");
    }

    return this.http
      .post<BooksResponse>(
        `/api/users/${encodeURIComponent(username)}/books`,
        book,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      )
      .pipe(
        map((response) => {
          this.books.set(response.books);
          return response.books;
        }),
      );
  }
}
