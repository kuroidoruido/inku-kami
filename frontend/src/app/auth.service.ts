import { HttpClient } from "@angular/common/http";
import { inject, Service, signal } from "@angular/core";
import { Observable } from "rxjs";

export interface Credentials {
  username: string;
  password: string;
}

export interface AuthSuccess {
  username: string;
}

const USERNAME_STORAGE_KEY = "inku-kami.username";

function readStoredUsername(): string | null {
  try {
    return localStorage.getItem(USERNAME_STORAGE_KEY);
  } catch {
    return null;
  }
}

@Service()
export class AuthService {
  private readonly http = inject(HttpClient);

  /** Nom de l'utilisateur connecte, ou `null` si personne n'est connecte. */
  readonly username = signal<string | null>(readStoredUsername());

  /** Enregistre l'utilisateur connecte et persiste sa session. */
  logIn(username: string): void {
    try {
      localStorage.setItem(USERNAME_STORAGE_KEY, username);
    } catch {
      // Stockage indisponible : la session ne survivra pas au rechargement.
    }
    this.username.set(username);
  }

  /** Cree un compte utilisateur. */
  signin(credentials: Credentials): Observable<AuthSuccess> {
    return this.http.post<AuthSuccess>("/api/users/signin", credentials);
  }

  /** Connecte un utilisateur existant. */
  login(credentials: Credentials): Observable<AuthSuccess> {
    return this.http.post<AuthSuccess>("/api/login", credentials);
  }
}
