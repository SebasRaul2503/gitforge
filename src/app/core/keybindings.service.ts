import { Injectable, inject } from '@angular/core';
import { LearnService } from '../education/learn.service';
import { RepositoryStore } from '../services/repository-store.service';
import { ToastService } from '../shared/ui/toast.service';

export interface KeyboardShortcut {
  readonly keys: string;
  readonly description: string;
}

/**
 * Centralised keyboard shortcut handling. Bound once at the root layout
 * via window-level keydown listener; never registers per-component
 * listeners that would compete with input focus.
 */
@Injectable({ providedIn: 'root' })
export class KeybindingsService {
  private readonly learn = inject(LearnService);
  private readonly store = inject(RepositoryStore);
  private readonly toasts = inject(ToastService);

  readonly shortcuts: readonly KeyboardShortcut[] = [
    { keys: '/', description: 'Focus the terminal input' },
    { keys: '⌘ K / Ctrl K', description: 'Focus the terminal input' },
    { keys: 'Esc', description: 'Clear commit selection / close lesson' },
    { keys: 'L', description: 'Toggle Learn mode' },
    { keys: '?', description: 'Show this shortcut sheet' },
  ];

  initialize(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (event) => this.handle(event));
  }

  private handle(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const editing =
      !!target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    if (event.key === 'Escape') {
      this.store.selectCommit(null);
      this.learn.closeLesson();
      return;
    }

    if (editing) return;

    if (event.key === '?' && event.shiftKey) {
      event.preventDefault();
      this.showShortcutSheet();
      return;
    }
    if (event.key === '/' || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
      event.preventDefault();
      this.focusTerminal();
      return;
    }
    if (event.key.toLowerCase() === 'l' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      this.learn.toggleLearnMode();
    }
  }

  private focusTerminal(): void {
    if (typeof document === 'undefined') return;
    const input = document.querySelector<HTMLInputElement>(
      'gf-terminal input[type="text"]',
    );
    if (input) input.focus();
  }

  private showShortcutSheet(): void {
    const body = this.shortcuts.map((s) => `${s.keys.padEnd(18, ' ')} ${s.description}`).join('\n');
    this.toasts.push('info', 'Keyboard shortcuts', body, 6500);
  }
}
