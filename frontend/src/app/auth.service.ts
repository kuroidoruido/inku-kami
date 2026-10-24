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

@Service()
export class AuthService {
  private readonly http = inject(HttpClient);

  /** Nom de l'utilisateur connecte, ou `null` si personne n'est connecte. */
  readonly username = signal<string | null>(null);

  /** Cree un compte utilisateur. */
  signin(credentials: Credentials): Observable<AuthSuccess> {
    return this.http.post<AuthSuccess>("/api/users/signin", credentials);
  }

  /** Connecte un utilisateur existant. */
  login(credentials: Credentials): Observable<AuthSuccess> {
    return this.http.post<AuthSuccess>("/api/login", credentials);
  }
}
