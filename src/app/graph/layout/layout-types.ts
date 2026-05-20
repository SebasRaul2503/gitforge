import type { CommitObject, ObjectId } from '../../models';

export interface PositionedCommit {
  readonly commit: CommitObject;
  /** Zero-based lane (column). */
  readonly lane: number;
  /** Zero-based row in topological order (0 = newest). */
  readonly row: number;
  /** Absolute pixel coordinates produced by the layout. */
  readonly x: number;
  readonly y: number;
  /** Names of branches whose tip is this commit. */
  readonly branches: readonly string[];
  /** True when HEAD currently resolves to this commit. */
  readonly isHead: boolean;
  /** True when HEAD is *directly* at this commit (no branch in between). */
  readonly isDetachedHead: boolean;
}

export type EdgeKind = 'first-parent' | 'merge';

export interface PositionedEdge {
  readonly id: string;
  readonly childId: ObjectId;
  readonly parentId: ObjectId;
  readonly kind: EdgeKind;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  /** Lane the edge primarily flows along (used for routing). */
  readonly lane: number;
}

export interface RepositoryLayout {
  readonly nodes: readonly PositionedCommit[];
  readonly edges: readonly PositionedEdge[];
  readonly width: number;
  readonly height: number;
  readonly laneCount: number;
}

export const LAYOUT_CONSTANTS = {
  rowHeight: 64,
  laneWidth: 56,
  paddingX: 56,
  paddingY: 56,
  nodeRadius: 12,
} as const;
