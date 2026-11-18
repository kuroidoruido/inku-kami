import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from "@angular/core";
import { provideRouter } from "@angular/router";
import { provideHttpClient } from "@angular/common/http";
import { routes } from "./app.routes";
import { FeaturesService } from "./features.service";
import { ThemeService } from "./theme.service";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => inject(FeaturesService).load()),
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
    provideRouter(routes),
    provideHttpClient(),
  ],
};
