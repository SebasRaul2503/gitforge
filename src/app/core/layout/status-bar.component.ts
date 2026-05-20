import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'gf-status-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer
      class="flex h-7 shrink-0 items-center justify-between gap-3 border-t border-surface-line px-4 font-mono text-[11px] text-ink-faint"
      role="contentinfo"
    >
      <div class="flex items-center gap-3">
        <span>v0.1.0 · phase 1 / 13</span>
        <span class="text-ink-faint/60">·</span>
        <span>foundation ready</span>
      </div>
      <div class="flex items-center gap-3">
        <span>frontend-only</span>
        <span class="text-ink-faint/60">·</span>
        <span>angular {{ angularVersion }} · signals · standalone</span>
      </div>
    </footer>
  `,
})
export class StatusBarComponent {
  protected readonly angularVersion = '20';
}
