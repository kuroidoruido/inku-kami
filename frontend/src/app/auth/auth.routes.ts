import { inject } from "@angular/core";
import { CanActivateFn, Router, Routes } from "@angular/router";
import { FeaturesService } from "../features.service";

/** Redirige vers la page 404 quand la creation de compte est desactivee. */
export const signinEnabledGuard: CanActivateFn = async () => {
  const features = inject(FeaturesService);
  const router = inject(Router);
  await features.load();
  return features.signinEnabled() === false
    ? router.parseUrl("/not-found")
    : true;
};

export const routes: Routes = [
  {
    path: "login",
    loadComponent: () => import("./login.component").then((m) => m.LoginComponent),
    title: "Inku Kami - Login",
  },
  {
    path: "signin",
    canActivate: [signinEnabledGuard],
    loadComponent: () => import("./signin.component").then((m) => m.SigninComponent),
    title: "Inku Kami - Signin",
  },
  {
    path: "signin/confirm",
    loadComponent: () =>
      import("./signin-confirm.component").then((m) => m.SigninConfirmComponent),
    title: "Inku Kami - Compte créé",
  },
];
