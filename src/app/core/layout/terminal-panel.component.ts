import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TerminalComponent } from '../../terminal/terminal.component';

@Component({
  selector: 'gf-terminal-panel',
  standalone: true,
  imports: [TerminalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0' },
  template: `<gf-terminal class="flex-1" />`,
})
export class TerminalPanelComponent {}
