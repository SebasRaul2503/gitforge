import { ChangeDetectionStrategy, Component } from '@angular/core';
import { InspectorComponent } from '../../inspector/inspector.component';

@Component({
  selector: 'gf-inspector-panel',
  standalone: true,
  imports: [InspectorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0' },
  template: `<gf-inspector class="flex-1" />`,
})
export class InspectorPanelComponent {}
