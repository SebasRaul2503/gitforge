import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'gf-toast-container',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="pointer-events-none fixed bottom-4 right-4 z-[100] flex max-w-sm flex-col gap-2"
      role="region"
      aria-label="Notifications"
    >
      @for (toast of toasts.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex max-w-sm items-start gap-3 rounded-md border bg-canvas-elevated/95 p-3 text-[12px] shadow-soft backdrop-blur gf-anim-fade-in"
          [class.border-info]="toast.kind === 'info'"
          [class.border-success]="toast.kind === 'success'"
          [class.border-warning]="toast.kind === 'warning'"
          [class.border-danger]="toast.kind === 'error'"
        >
          <span
            class="mt-1 size-1.5 shrink-0 rounded-full"
            [class.bg-info]="toast.kind === 'info'"
            [class.bg-success]="toast.kind === 'success'"
            [class.bg-warning]="toast.kind === 'warning'"
            [class.bg-danger]="toast.kind === 'error'"
          ></span>
          <div class="flex-1">
            <p class="text-[12.5px] font-semibold tracking-tight text-ink-strong">{{ toast.title }}</p>
            @if (toast.body) {
              <p class="mt-0.5 text-[12px] leading-relaxed text-ink-muted">{{ toast.body }}</p>
            }
          </div>
          <button
            type="button"
            class="gf-focus-ring rounded-sm px-1 text-ink-faint hover:text-ink-base"
            (click)="toasts.dismiss(toast.id)"
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  protected readonly toasts = inject(ToastService);
}
