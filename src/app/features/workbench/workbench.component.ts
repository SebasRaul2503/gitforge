import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TopNavComponent } from '../../core/layout/top-nav.component';
import { TerminalPanelComponent } from '../../core/layout/terminal-panel.component';
import { GraphCanvasComponent } from '../../core/layout/graph-canvas.component';
import { InspectorPanelComponent } from '../../core/layout/inspector-panel.component';
import { StatusBarComponent } from '../../core/layout/status-bar.component';

@Component({
  selector: 'gf-workbench',
  standalone: true,
  imports: [
    TopNavComponent,
    TerminalPanelComponent,
    GraphCanvasComponent,
    InspectorPanelComponent,
    StatusBarComponent,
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
          <gf-inspector-panel class="flex-1" />
        </aside>
      </main>

      <gf-status-bar />
    </div>
  `,
})
export class WorkbenchComponent {}
