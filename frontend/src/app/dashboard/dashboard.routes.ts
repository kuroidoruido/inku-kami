import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "read-stack",
    loadComponent: () => import("./user-dashboard.component").then((m) => m.UserDashboardComponent),
    title: "Inku Kami - Ma pile",
  },
];
