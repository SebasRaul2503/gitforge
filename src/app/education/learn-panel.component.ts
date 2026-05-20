import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LearnService } from './learn.service';
import { TerminalService } from '../terminal/terminal.service';

@Component({
  selector: 'gf-learn-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0' },
  template: `
    <section
      class="gf-surface flex min-h-0 w-full flex-col overflow-hidden gf-anim-fade-in"
      aria-label="Guided learning"
    >
      <header class="flex items-center justify-between border-b border-surface-line px-4 py-2">
        <span class="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint">
          learn
        </span>
        @if (lesson()) {
          <button
            type="button"
            class="gf-focus-ring rounded-md border border-surface-line bg-canvas-elevated px-2 py-1 font-mono text-[10.5px] text-ink-muted hover:text-ink-base"
            (click)="learn.closeLesson()"
          >
            ← lessons
          </button>
        }
      </header>

      @if (!lesson()) {
        <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4">
          <p class="text-[12.5px] leading-relaxed text-ink-muted">
            Five short lessons, each focused on one mental model. Pick one and walk through it
            at your own pace — every command runs against your live simulator.
          </p>
          <ul class="space-y-2">
            @for (l of learn.lessons; track l.id) {
              <li>
                <button
                  type="button"
                  class="gf-focus-ring group flex w-full flex-col gap-1 rounded-md border border-surface-line bg-canvas-elevated/60 p-3 text-left transition-colors hover:border-surface-line-strong hover:bg-canvas-elevated"
                  (click)="learn.openLesson(l.id)"
                >
                  <span class="flex items-center justify-between gap-3">
                    <span class="text-[13px] font-semibold tracking-tight text-ink-strong">
                      {{ l.title }}
                    </span>
                    <span class="font-mono text-[10.5px] text-ink-faint">{{ l.minutes }} min</span>
                  </span>
                  <span class="text-[12px] text-ink-muted">{{ l.subtitle }}</span>
                </button>
              </li>
            }
          </ul>
        </div>
      } @else if (lesson(); as l) {
        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-4">
          <header>
            <h3 class="text-[14px] font-semibold tracking-tight text-ink-strong">{{ l.title }}</h3>
            <p class="mt-0.5 text-[12px] text-ink-muted">{{ l.subtitle }}</p>
          </header>

          <div class="flex items-center gap-1.5">
            @for (s of l.steps; track s.id; let i = $index) {
              <span
                class="h-1 flex-1 rounded-full"
                [class.bg-accent-400]="i === learn.stepIndex()"
                [class.bg-surface-line]="i !== learn.stepIndex()"
                [class.opacity-60]="i > learn.stepIndex()"
              ></span>
            }
          </div>

          @if (step(); as s) {
            <article class="space-y-3">
              <header class="flex items-center gap-2">
                <span class="gf-chip">{{ s.kind }}</span>
                <h4 class="text-[13px] font-semibold tracking-tight text-ink-strong">{{ s.title }}</h4>
              </header>
              @for (paragraph of s.body; track $index) {
                <p class="text-[12.5px] leading-relaxed text-ink-base">{{ paragraph }}</p>
              }
              @if (s.takeaways && s.takeaways.length > 0) {
                <ul
                  class="rounded-md border border-surface-line bg-canvas-elevated/60 p-3 text-[12px] leading-relaxed text-ink-muted"
                >
                  @for (t of s.takeaways; track $index) {
                    <li class="flex gap-2 text-ink-base">
                      <span class="text-accent-300">·</span>
                      <span>{{ t }}</span>
                    </li>
                  }
                </ul>
              }
              @if (s.tryCommand) {
                <button
                  type="button"
                  class="gf-focus-ring inline-flex w-full items-center justify-between gap-2 rounded-md border border-accent-500/40 bg-accent-500/10 px-3 py-2 text-left font-mono text-[12px] text-accent-100 hover:border-accent-400/60 hover:bg-accent-500/15"
                  (click)="runCommand(s.tryCommand!)"
                >
                  <span>
                    <span class="text-accent-300">$</span>
                    <span class="ml-2 text-accent-100">{{ s.tryCommand }}</span>
                  </span>
                  <span class="font-sans text-[10.5px] uppercase tracking-[0.18em] text-accent-200">
                    run →
                  </span>
                </button>
              }
            </article>
          }
        </div>

        @if (lesson(); as lessonForFooter) {
          <footer class="flex items-center justify-between gap-2 border-t border-surface-line px-4 py-2">
            <button
              type="button"
              class="gf-focus-ring rounded-md border border-surface-line bg-canvas-elevated px-2.5 py-1.5 font-mono text-[11px] text-ink-muted disabled:opacity-40"
              [disabled]="learn.stepIndex() === 0"
              (click)="learn.previousStep()"
            >
              prev
            </button>
            <span class="font-mono text-[11px] text-ink-faint">
              step {{ learn.stepIndex() + 1 }} of {{ lessonForFooter.steps.length }}
            </span>
            <button
              type="button"
              class="gf-focus-ring rounded-md border border-accent-500/50 bg-accent-500/20 px-2.5 py-1.5 font-mono text-[11px] text-accent-100 disabled:opacity-40"
              [disabled]="learn.stepIndex() >= lessonForFooter.steps.length - 1"
              (click)="learn.nextStep()"
            >
              next
            </button>
          </footer>
        }
      }
    </section>
  `,
})
export class LearnPanelComponent {
  protected readonly learn = inject(LearnService);
  private readonly terminal = inject(TerminalService);

  protected readonly lesson = this.learn.activeLesson;
  protected readonly step = this.learn.activeStep;

  protected readonly hasLesson = computed(() => this.lesson() !== null);

  protected runCommand(command: string): void {
    this.terminal.submit(command);
  }
}
