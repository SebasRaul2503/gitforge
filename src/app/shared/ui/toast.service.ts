import { Injectable, signal } from '@angular/core';

export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface Toast {
  readonly id: string;
  readonly kind: ToastKind;
  readonly title: string;
  readonly body?: string;
  readonly timeoutMs: number;
}

let counter = 0;
const DEFAULT_TIMEOUT = 4500;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly toastsSignal = signal<readonly Toast[]>([]);
  readonly toasts = this.toastsSignal.asReadonly();

  push(
    kind: ToastKind,
    title: string,
    body?: string,
    timeoutMs: number = DEFAULT_TIMEOUT,
  ): string {
    counter += 1;
    const id = `t-${counter}`;
    const toast: Toast = body !== undefined
      ? { id, kind, title, body, timeoutMs }
      : { id, kind, title, timeoutMs };
    this.toastsSignal.update((current) => [...current, toast]);
    if (timeoutMs > 0) {
      setTimeout(() => this.dismiss(id), timeoutMs);
    }
    return id;
  }

  dismiss(id: string): void {
    this.toastsSignal.update((current) => current.filter((t) => t.id !== id));
  }
}
