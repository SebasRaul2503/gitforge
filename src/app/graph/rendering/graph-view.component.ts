import {
  ChangeDetectionStrategy,
  Component,
  ViewChild,
  computed,
  inject,
  signal,
  type AfterViewInit,
} from '@angular/core';
import { RepositoryStore } from '../../services/repository-store.service';
import {
  LAYOUT_CONSTANTS,
  edgePath,
  laneColor,
  type PositionedCommit,
  type PositionedEdge,
} from '../layout';
import { shortenId, type ObjectId } from '../../models/object-id';
import { PanZoomDirective } from '../interactions/pan-zoom.directive';

@Component({
  selector: 'gf-graph-view',
  standalone: true,
  imports: [PanZoomDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full w-full' },
  template: `
    <div class="relative h-full w-full overflow-hidden">
      <div class="pointer-events-none absolute inset-0 z-0 opacity-[0.55]" aria-hidden="true"
        style="
          background-image:
            linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
          background-size: 32px 32px;
          mask-image: radial-gradient(ellipse at center, black 40%, transparent 80%);
        "
      ></div>

      @if (layout().nodes.length === 0) {
        <div class="absolute inset-0 z-20 flex items-center justify-center">
          <div class="max-w-sm rounded-md border border-dashed border-surface-line bg-canvas-elevated/80 p-6 text-center shadow-soft backdrop-blur">
            <p class="font-mono text-[10.5px] uppercase tracking-[0.18em] text-ink-faint">empty repository</p>
            <p class="mt-2 text-[13px] font-semibold tracking-tight text-ink-strong">
              Nothing committed yet.
            </p>
            <p class="mt-2 text-[12px] leading-relaxed text-ink-muted">
              Try <span class="font-mono text-accent-200">:write README.md "hello"</span>,
              then <span class="font-mono text-accent-200">git add README.md</span>,
              then <span class="font-mono text-accent-200">git commit -m "first"</span>.
            </p>
          </div>
        </div>
      }

      <svg
        gfPanZoom
        #panZoom="gfPanZoom"
        class="relative z-10 h-full w-full select-none touch-none"
        [attr.viewBox]="viewBox()"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Repository commit graph"
      >
        <g [attr.transform]="panZoom.svgTransform()">
          @for (edge of layout().edges; track edge.id) {
            <path
              class="gf-graph-edge"
              [attr.d]="pathFor(edge)"
              [attr.stroke]="strokeFor(edge)"
              [attr.stroke-dasharray]="edge.kind === 'merge' ? '4 4' : null"
              stroke-width="1.6"
              stroke-linecap="round"
              fill="none"
              opacity="0.8"
            />
          }

          @for (node of layout().nodes; track node.commit.id) {
            <g
              class="gf-graph-node cursor-pointer"
              [attr.transform]="'translate(' + node.x + ' ' + node.y + ')'"
              (click)="onSelect(node.commit.id)"
              (pointerenter)="onHover(node.commit.id)"
              (pointerleave)="onHover(null)"
              data-no-pan
              tabindex="0"
              role="button"
              [attr.aria-label]="'Commit ' + shortId(node.commit.id) + ' — ' + node.commit.message"
            >
              <circle
                r="18"
                fill="transparent"
                [attr.stroke]="laneColor(node.lane)"
                stroke-opacity="0.18"
                stroke-width="6"
                [class.gf-anim-pulse]="isHovered(node.commit.id) || isFresh(node.commit.id)"
              />
              <circle
                [attr.r]="radius"
                [attr.fill]="fillFor(node)"
                [attr.stroke]="strokeRingFor(node)"
                stroke-width="2"
              />
              @if (node.commit.parentIds.length >= 2) {
                <circle r="3.6" fill="#0c1017" />
              }

              <text
                [attr.x]="radius + 12"
                y="4"
                class="select-none"
                fill="#c9d1de"
                font-family="var(--font-mono)"
                font-size="11"
              >
                {{ shortId(node.commit.id) }}
                <tspan fill="#7c8597">·</tspan>
                <tspan fill="#7c8597">{{ truncated(node.commit.message) }}</tspan>
              </text>

              @for (branch of node.branches; track branch; let i = $index) {
                <g [attr.transform]="'translate(' + (radius + 12) + ' ' + (-14 - i * 16) + ')'">
                  <rect
                    x="0"
                    y="-9"
                    rx="4"
                    ry="4"
                    [attr.width]="branchPillWidth(branch)"
                    height="18"
                    [attr.fill]="laneColor(node.lane)"
                    fill-opacity="0.14"
                    [attr.stroke]="laneColor(node.lane)"
                    stroke-opacity="0.5"
                  />
                  <text
                    x="8"
                    y="3"
                    font-family="var(--font-mono)"
                    font-size="10.5"
                    [attr.fill]="laneColor(node.lane)"
                  >
                    {{ branch }}
                  </text>
                </g>
              }

              @if (node.isHead) {
                <g
                  [attr.transform]="
                    'translate(' +
                    (radius + 12) +
                    ' ' +
                    (-14 - node.branches.length * 16) +
                    ')'
                  "
                >
                  <rect
                    x="0"
                    y="-9"
                    rx="4"
                    ry="4"
                    width="46"
                    height="18"
                    [attr.fill]="node.isDetachedHead ? '#ff5c75' : '#f2f5fb'"
                    fill-opacity="0.92"
                  />
                  <text
                    x="8"
                    y="3"
                    font-family="var(--font-mono)"
                    font-size="10.5"
                    font-weight="600"
                    [attr.fill]="node.isDetachedHead ? '#fff' : '#07090d'"
                  >
                    HEAD
                  </text>
                </g>
              }
            </g>
          }
        </g>
      </svg>

      <div class="pointer-events-none absolute bottom-3 left-3 z-20 flex gap-1.5">
        <button
          type="button"
          class="gf-focus-ring pointer-events-auto rounded-md border border-surface-line bg-canvas-elevated/80 px-2 py-1 font-mono text-[11px] text-ink-muted backdrop-blur hover:text-ink-base"
          (click)="panZoom.zoomBy(1.2)"
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          class="gf-focus-ring pointer-events-auto rounded-md border border-surface-line bg-canvas-elevated/80 px-2 py-1 font-mono text-[11px] text-ink-muted backdrop-blur hover:text-ink-base"
          (click)="panZoom.zoomBy(1 / 1.2)"
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          class="gf-focus-ring pointer-events-auto rounded-md border border-surface-line bg-canvas-elevated/80 px-2 py-1 font-mono text-[11px] text-ink-muted backdrop-blur hover:text-ink-base"
          (click)="fit()"
          aria-label="Fit to view"
        >
          ⤢
        </button>
      </div>
    </div>
  `,
})
export class GraphViewComponent implements AfterViewInit {
  private readonly store = inject(RepositoryStore);

  @ViewChild('panZoom') private readonly panZoom!: PanZoomDirective;

  protected readonly layout = this.store.layout;
  protected readonly selected = this.store.selectedCommitId;
  protected readonly hovered = this.store.hoveredCommitId;
  protected readonly recentlyCreated = this.store.recentlyCreated;

  protected readonly radius = LAYOUT_CONSTANTS.nodeRadius;
  protected readonly laneColor = laneColor;
  protected readonly shortId = (id: ObjectId): string => shortenId(id);
  private readonly viewportSignal = signal({ width: 1200, height: 600 });

  protected readonly viewBox = computed(() => {
    const { width, height } = this.viewportSignal();
    return `0 0 ${width} ${height}`;
  });

  ngAfterViewInit(): void {
    queueMicrotask(() => this.fit());
  }

  protected fit(): void {
    const { width, height } = this.layout();
    this.panZoom.fitContent(width, height);
  }

  protected onSelect(id: ObjectId): void {
    const current = this.store.selectedCommitId();
    this.store.selectCommit(current === id ? null : id);
  }

  protected onHover(id: ObjectId | null): void {
    this.store.hoverCommit(id);
  }

  protected isHovered(id: ObjectId): boolean {
    return this.hovered() === id;
  }

  protected isFresh(id: ObjectId): boolean {
    return this.recentlyCreated().has(id);
  }

  protected pathFor(edge: PositionedEdge): string {
    return edgePath(edge);
  }

  protected strokeFor(edge: PositionedEdge): string {
    return laneColor(edge.lane);
  }

  protected fillFor(node: PositionedCommit): string {
    if (this.selected() === node.commit.id) return '#f4b740';
    if (this.hovered() === node.commit.id) return laneColor(node.lane);
    return '#0c1017';
  }

  protected strokeRingFor(node: PositionedCommit): string {
    if (node.isDetachedHead) return '#ff5c75';
    if (this.selected() === node.commit.id) return '#f4b740';
    return laneColor(node.lane);
  }

  protected truncated(message: string): string {
    const firstLine = message.split('\n')[0] ?? message;
    return firstLine.length > 56 ? `${firstLine.slice(0, 55)}…` : firstLine;
  }

  protected branchPillWidth(name: string): number {
    return 16 + name.length * 6.4;
  }
}
