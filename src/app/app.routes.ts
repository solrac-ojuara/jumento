import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { Lobby } from './pages/lobby/lobby';

export const routes: Routes = [
  { path: '', component: Home,   title: 'Jogo do Jumento' },
    { path: 'sala/:codigo', component: Lobby, title: 'Sala — Jogo do Jumento' },
  { path: '**', redirectTo: '' }
];
