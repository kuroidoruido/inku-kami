import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "login",
    loadComponent: () => import("./login.component").then((m) => m.LoginComponent),
    title: "Inku Kami - Login",
  },
  {
    path: "signin",
    loadComponent: () => import("./signin.component").then((m) => m.SigninComponent),
    title: "Inku Kami - Signin",
  },
];
