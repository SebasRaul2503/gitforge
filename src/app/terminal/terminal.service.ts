import { Injectable, computed, inject, signal } from '@angular/core';
import { RepositoryStore } from '../services/repository-store.service';
import { dispatchCommand } from '../simulation/command-dispatcher';
import type { ObjectId } from '../models';
import { ToastService } from '../shared/ui/toast.service';
import type { TerminalEntry } from './terminal-history.types';

let entryCounter = 0;
function nextId(prefix: string): string {
  entryCounter += 1;
  return `${prefix}-${entryCounter}`;
}

const WELCOME_ENTRIES: readonly TerminalEntry[] = [
  {
    kind: 'lines',
    id: nextId('welcome'),
    lines: [
      { kind: 'stdout', text: 'GitForge — interactive Git internals visualizer.' },
      { kind: 'note', text: '# A demo repository is preloaded. Try ":help" to list available commands.' },
    ],
  },
];

/**
 * Manages the terminal's command history, output buffer, and command
 * recall (↑/↓). The dispatcher itself is pure — this service just owns
 * the UI-facing state around it.
 */
@Injectable({ providedIn: 'root' })
export class TerminalService {
  private readonly store = inject(RepositoryStore);
  private readonly toasts = inject(ToastService);

  private readonly entriesSignal = signal<readonly TerminalEntry[]>(WELCOME_ENTRIES);
  private readonly commandHistorySignal = signal<readonly string[]>([]);
  private readonly recallIndexSignal = signal<number>(-1);
  private readonly recentlyCreatedSignal = signal<readonly ObjectId[]>([]);

  readonly entries = this.entriesSignal.asReadonly();
  readonly commandHistory = this.commandHistorySignal.asReadonly();
  readonly recentlyCreated = this.recentlyCreatedSignal.asReadonly();

  readonly recentlyCreatedSet = computed(() => new Set(this.recentlyCreatedSignal()));

  submit(rawCommand: string): void {
    const command = rawCommand;
    const repo = this.store.repository();
    const { result } = dispatchCommand(repo, command);

    if (command.trim().length > 0) {
      const history = this.commandHistorySignal();
      const next = history[history.length - 1] === command ? history : [...history, command];
      this.commandHistorySignal.set(next);
    }
    this.recallIndexSignal.set(-1);

    const appended: TerminalEntry[] = [];
    if (command.trim().length > 0) {
      appended.push({ kind: 'prompt', id: nextId('p'), command });
    }

    if (result.kind === 'ok') {
      this.store.setRepository(result.outcome.repository, result.outcome.createdObjects);
      this.recentlyCreatedSignal.set(result.outcome.createdObjects);
      if (result.outcome.logLines.length > 0) {
        appended.push({ kind: 'lines', id: nextId('l'), lines: result.outcome.logLines });
      }
      if (result.outcome.narrative.length > 0) {
        appended.push({ kind: 'narrative', id: nextId('n'), bullets: result.outcome.narrative });
      }
      for (const warning of result.outcome.warnings) {
        this.toasts.push('warning', 'Heads up', warning);
      }
    } else if (result.kind === 'error' && result.message.length > 0) {
      this.toasts.push('error', result.message, result.hint);
      const errorEntry: TerminalEntry = result.hint !== undefined
        ? { kind: 'error', id: nextId('e'), message: result.message, hint: result.hint }
        : { kind: 'error', id: nextId('e'), message: result.message };
      appended.push(errorEntry);
    }

    this.entriesSignal.update((current) => [...current, ...appended]);
  }

  recallPrevious(currentInput: string): string {
    const history = this.commandHistorySignal();
    if (history.length === 0) return currentInput;
    const next = Math.min(history.length - 1, this.recallIndexSignal() + 1);
    this.recallIndexSignal.set(next);
    return history[history.length - 1 - next] ?? currentInput;
  }

  recallNext(): string {
    const index = this.recallIndexSignal();
    if (index <= 0) {
      this.recallIndexSignal.set(-1);
      return '';
    }
    const next = index - 1;
    this.recallIndexSignal.set(next);
    const history = this.commandHistorySignal();
    return history[history.length - 1 - next] ?? '';
  }

  clear(): void {
    this.entriesSignal.set([
      {
        kind: 'lines',
        id: nextId('cleared'),
        lines: [{ kind: 'note', text: '# terminal cleared' }],
      },
    ]);
  }
}
