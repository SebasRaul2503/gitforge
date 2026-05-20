import { ChangeDetectionStrategy, Component, type OnInit, computed, inject } from '@angular/core';
import { TopNavComponent } from '../../core/layout/top-nav.component';
import { TerminalPanelComponent } from '../../core/layout/terminal-panel.component';
import { GraphCanvasComponent } from '../../core/layout/graph-canvas.component';
import { InspectorPanelComponent } from '../../core/layout/inspector-panel.component';
import { StatusBarComponent } from '../../core/layout/status-bar.component';
import { LearnPanelComponent } from '../../education/learn-panel.component';
import { LearnService } from '../../education/learn.service';
import { KeybindingsService } from '../../core/keybindings.service';
import { ToastContainerComponent } from '../../shared/ui/toast-container.component';

@Component({
  selector: 'gf-workbench',
  standalone: true,
  imports: [
    TopNavComponent,
    TerminalPanelComponent,
    GraphCanvasComponent,
    InspectorPanelComponent,
    LearnPanelComponent,
    StatusBarComponent,
    ToastContainerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-dvh w-dvw flex-col overflow-hidden">
      <gf-top-nav />

      <main class="flex min-h-0 flex-1 gap-3 px-3 pb-3">
        <aside class="hidden w-[340px] shrink-0 md:flex">
          <gf-terminal-panel class="flex-1" />
        </aside>

        <section class="min-w-0 flex-1">
          <gf-graph-canvas class="block h-full" />
        </section>

        <aside class="hidden w-[380px] shrink-0 lg:flex">
          @if (showLearn()) {
            <gf-learn-panel class="flex-1" />
          } @else {
            <gf-inspector-panel class="flex-1" />
          }
        </aside>
      </main>

      <gf-status-bar />
      <gf-toast-container />
    </div>
  `,
})
export class WorkbenchComponent implements OnInit {
  private readonly learn = inject(LearnService);
  private readonly keybindings = inject(KeybindingsService);
  protected readonly showLearn = computed(() => this.learn.learnMode());

  ngOnInit(): void {
    this.keybindings.initialize();
  }
}
