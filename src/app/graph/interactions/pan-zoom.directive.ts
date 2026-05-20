import {
  Directive,
  ElementRef,
  HostListener,
  Output,
  EventEmitter,
  computed,
  inject,
  signal,
} from '@angular/core';

export interface ViewTransform {
  readonly tx: number;
  readonly ty: number;
  readonly scale: number;
}

const MIN_SCALE = 0.25;
const MAX_SCALE = 3;
const WHEEL_SENSITIVITY = 0.0015;

/**
 * Pan/zoom controller. Attaches to a host element, listens for wheel and
 * pointer events, and emits an updated `ViewTransform` consumers can apply
 * as `transform="translate(tx ty) scale(scale)"` on an SVG group.
 *
 * Wheel = zoom (anchored to the cursor). Drag = pan. Trackpad pinches
 * arrive as `wheel` events with `ctrlKey` set; we treat them the same as
 * scroll-wheel zoom.
 */
@Directive({
  selector: '[gfPanZoom]',
  standalone: true,
  exportAs: 'gfPanZoom',
})
export class PanZoomDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly transformSignal = signal<ViewTransform>({ tx: 0, ty: 0, scale: 1 });
  readonly transform = this.transformSignal.asReadonly();

  readonly cssTransform = computed(() => {
    const t = this.transformSignal();
    return `translate(${t.tx}px, ${t.ty}px) scale(${t.scale})`;
  });

  readonly svgTransform = computed(() => {
    const t = this.transformSignal();
    return `translate(${t.tx} ${t.ty}) scale(${t.scale})`;
  });

  @Output() readonly viewTransformChange = new EventEmitter<ViewTransform>();

  private dragOriginX = 0;
  private dragOriginY = 0;
  private dragStartTx = 0;
  private dragStartTy = 0;
  private dragging = false;
  private activePointerId: number | null = null;

  setTransform(next: ViewTransform): void {
    const scale = clamp(next.scale, MIN_SCALE, MAX_SCALE);
    const value = { tx: next.tx, ty: next.ty, scale };
    this.transformSignal.set(value);
    this.viewTransformChange.emit(value);
  }

  resetTransform(): void {
    this.setTransform({ tx: 0, ty: 0, scale: 1 });
  }

  fitContent(contentWidth: number, contentHeight: number): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    if (contentWidth <= 0 || contentHeight <= 0 || rect.width <= 0 || rect.height <= 0) {
      this.resetTransform();
      return;
    }
    const padding = 24;
    const scaleX = (rect.width - padding * 2) / contentWidth;
    const scaleY = (rect.height - padding * 2) / contentHeight;
    const scale = clamp(Math.min(scaleX, scaleY), MIN_SCALE, MAX_SCALE);
    const tx = (rect.width - contentWidth * scale) / 2;
    const ty = (rect.height - contentHeight * scale) / 2;
    this.setTransform({ tx, ty, scale });
  }

  zoomBy(factor: number): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.applyZoom(rect.width / 2, rect.height / 2, factor, rect);
  }

  @HostListener('wheel', ['$event'])
  onWheel(event: WheelEvent): void {
    event.preventDefault();
    const rect = this.host.nativeElement.getBoundingClientRect();
    const pointerX = event.clientX - rect.left;
    const pointerY = event.clientY - rect.top;
    const factor = Math.exp(-event.deltaY * WHEEL_SENSITIVITY);
    this.applyZoom(pointerX, pointerY, factor, rect);
  }

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 && event.button !== 1) return;
    const target = event.target as Element | null;
    if (target && target.closest('[data-no-pan]')) return;
    const current = this.transformSignal();
    this.dragging = true;
    this.activePointerId = event.pointerId;
    this.dragOriginX = event.clientX;
    this.dragOriginY = event.clientY;
    this.dragStartTx = current.tx;
    this.dragStartTy = current.ty;
    this.host.nativeElement.setPointerCapture(event.pointerId);
    this.host.nativeElement.style.cursor = 'grabbing';
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    if (!this.dragging || event.pointerId !== this.activePointerId) return;
    const dx = event.clientX - this.dragOriginX;
    const dy = event.clientY - this.dragOriginY;
    const current = this.transformSignal();
    this.setTransform({ tx: this.dragStartTx + dx, ty: this.dragStartTy + dy, scale: current.scale });
  }

  @HostListener('pointerup', ['$event'])
  @HostListener('pointercancel', ['$event'])
  onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== this.activePointerId) return;
    this.dragging = false;
    this.activePointerId = null;
    try {
      this.host.nativeElement.releasePointerCapture(event.pointerId);
    } catch {
      // ignore — capture may have been released by a previous handler
    }
    this.host.nativeElement.style.cursor = '';
  }

  private applyZoom(originX: number, originY: number, factor: number, rect: DOMRect): void {
    const current = this.transformSignal();
    const nextScale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE);
    const ratio = nextScale / current.scale;
    if (ratio === 1) {
      void rect;
      return;
    }
    const tx = originX - (originX - current.tx) * ratio;
    const ty = originY - (originY - current.ty) * ratio;
    this.setTransform({ tx, ty, scale: nextScale });
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
