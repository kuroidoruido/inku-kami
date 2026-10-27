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

export interface LoginSuccess {
  username: string;
  accessToken: string;
}

const USERNAME_STORAGE_KEY = "inku-kami.username";
const ACCESS_TOKEN_STORAGE_KEY = "inku-kami.access-token";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

@Service()
export class AuthService {
  private readonly http = inject(HttpClient);

  /** Nom de l'utilisateur connecte, ou `null` si personne n'est connecte. */
  readonly username = signal<string | null>(readStorage(USERNAME_STORAGE_KEY));

  /** Jeton d'acces de la session ouverte, ou `null` si aucune. */
  readonly accessToken = signal<string | null>(
    readStorage(ACCESS_TOKEN_STORAGE_KEY),
  );

  /** Enregistre l'utilisateur connecte et persiste sa session. */
  logIn(username: string, accessToken: string): void {
    try {
      localStorage.setItem(USERNAME_STORAGE_KEY, username);
      localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, accessToken);
    } catch {
      // Stockage indisponible : la session ne survivra pas au rechargement.
    }
    this.username.set(username);
    this.accessToken.set(accessToken);
  }

  /** Ferme la session ouverte et efface sa persistance. */
  logOut(): void {
    try {
      localStorage.removeItem(USERNAME_STORAGE_KEY);
      localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    } catch {
      // Stockage indisponible : rien a effacer.
    }
    this.username.set(null);
    this.accessToken.set(null);
  }

  /** Cree un compte utilisateur. */
  signin(credentials: Credentials): Observable<AuthSuccess> {
    return this.http.post<AuthSuccess>("/api/users/signin", credentials);
  }

  /** Connecte un utilisateur existant et ouvre une session. */
  login(credentials: Credentials): Observable<LoginSuccess> {
    return this.http.post<LoginSuccess>("/api/login", credentials);
  }
}
