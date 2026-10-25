import { HttpClient } from "@angular/common/http";
import { inject, Service, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";

interface Features {
  signin: boolean;
}

@Service()
export class FeaturesService {
  private readonly http = inject(HttpClient);

  /** Creation de compte autorisee, `null` tant que le backend n'a pas repondu. */
  readonly signinEnabled = signal<boolean | null>(null);

  private loading: Promise<void> | null = null;

  /** Charge l'etat des fonctionnalites (une seule requete par instance). */
  load(): Promise<void> {
    this.loading ??= this.fetchFeatures();
    return this.loading;
  }

  private async fetchFeatures(): Promise<void> {
    try {
      const features = await firstValueFrom(
        this.http.get<Features>("/api/features"),
      );
      this.signinEnabled.set(features.signin);
    } catch {
      this.signinEnabled.set(true);
    }
  }
}
