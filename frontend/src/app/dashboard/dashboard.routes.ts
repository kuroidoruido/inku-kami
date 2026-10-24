import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "",
    loadComponent: () => import("./user-dashboard.component").then((m) => m.UserDashboardComponent),
    title: "Inku Kami - Tableau de bord",
  },
];
