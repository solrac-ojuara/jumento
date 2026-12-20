import { Injectable, effect, signal } from '@angular/core';

const STORAGE_KEY = 'jumento.nickname';

@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly nickname = signal(this.read());

  constructor() {
    effect(() => {
      const value = this.nickname();
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, value);
    });
  }

  private read(): string {
    return typeof localStorage !== 'undefined' ? (localStorage.getItem(STORAGE_KEY) ?? '') : '';
  }
}
