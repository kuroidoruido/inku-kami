import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { inject, Service, signal } from "@angular/core";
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
}
