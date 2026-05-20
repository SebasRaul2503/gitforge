import type { CommitObject, ObjectId, Repository } from '../../models';
import { branchesAt, resolveHead, topologicalOrder } from '../../utils/graph-traversal';
import {
  LAYOUT_CONSTANTS,
  type PositionedCommit,
  type PositionedEdge,
  type RepositoryLayout,
} from './layout-types';

/**
 * Build a "git graph" layout from a repository.
 *
 * Algorithm (a deterministic variant of the classic git-graph algorithm):
 *
 *   1. Compute the topological order of every commit reachable from any
 *      branch tip or detached HEAD, then reverse it so newest commits are
 *      visited first.
 *
 *   2. Walk newest → oldest, maintaining a list of "active lanes". For
 *      each commit:
 *        - if a child previously reserved a lane for it, use that;
 *        - otherwise allocate the smallest free lane.
 *      Then reserve the same lane for its FIRST parent (the lane "flows"
 *      with primary history) and allocate fresh lanes for the remaining
 *      parents (merges fork into the right).
 *
 *   3. Vertical position is set from the topological row index; horizontal
 *      position is derived from the lane. The result is stable across
 *      identical inputs — a key property for smooth animations.
 *
 * The function is pure: it never reads or writes any external state.
 */
export function computeLaneLayout(repo: Repository): RepositoryLayout {
  const headIds = collectHeadIds(repo);
  if (headIds.length === 0) {
    return emptyLayout();
  }

  const ordered = topologicalOrder(repo, headIds);
  if (ordered.length === 0) {
    return emptyLayout();
  }

  const newestFirst = [...ordered].reverse();
  const lanes = new Map<ObjectId, number>();
  const reservations: (ObjectId | null)[] = [];
  const rowByCommit = new Map<ObjectId, number>();

  newestFirst.forEach((commit, index) => {
    rowByCommit.set(commit.id, index);
    const lane = claimLane(reservations, commit.id);
    lanes.set(commit.id, lane);
    reservations[lane] = null;

    const [firstParent, ...otherParents] = commit.parentIds;
    if (firstParent && !lanes.has(firstParent)) {
      reservations[lane] = firstParent;
    }
    for (const parent of otherParents) {
      if (lanes.has(parent)) continue;
      const merged = claimFreshLane(reservations);
      reservations[merged] = parent;
    }
  });

  const headCommit = resolveHead(repo);
  const headCommitId = headCommit?.id ?? null;
  const detachedHeadId =
    repo.head?.mode === 'detached' ? repo.head.commitId : null;

  const nodes: PositionedCommit[] = newestFirst.map((commit, row) => {
    const lane = lanes.get(commit.id) ?? 0;
    return {
      commit,
      lane,
      row,
      x: laneToX(lane),
      y: rowToY(row),
      branches: branchesAt(repo, commit.id),
      isHead: headCommitId === commit.id,
      isDetachedHead: detachedHeadId === commit.id,
    };
  });

  const nodesById = new Map<ObjectId, PositionedCommit>(
    nodes.map((node) => [node.commit.id, node]),
  );

  const edges: PositionedEdge[] = [];
  for (const node of nodes) {
    node.commit.parentIds.forEach((parentId, parentIndex) => {
      const parentNode = nodesById.get(parentId);
      if (!parentNode) return;
      edges.push({
        id: `${node.commit.id}->${parentId}`,
        childId: node.commit.id,
        parentId,
        kind: parentIndex === 0 ? 'first-parent' : 'merge',
        fromX: node.x,
        fromY: node.y,
        toX: parentNode.x,
        toY: parentNode.y,
        lane: Math.min(node.lane, parentNode.lane),
      });
    });
  }

  const laneCount = reservations.length;
  const width = Math.max(
    LAYOUT_CONSTANTS.paddingX * 2,
    laneToX(Math.max(0, laneCount - 1)) + LAYOUT_CONSTANTS.paddingX,
  );
  const height = Math.max(
    LAYOUT_CONSTANTS.paddingY * 2,
    rowToY(nodes.length - 1) + LAYOUT_CONSTANTS.paddingY,
  );

  return { nodes, edges, width, height, laneCount };
}

function emptyLayout(): RepositoryLayout {
  return {
    nodes: [],
    edges: [],
    width: LAYOUT_CONSTANTS.paddingX * 2,
    height: LAYOUT_CONSTANTS.paddingY * 2,
    laneCount: 0,
  };
}

function collectHeadIds(repo: Repository): ObjectId[] {
  const ids = new Set<ObjectId>();
  for (const branch of repo.branches.values()) {
    ids.add(branch.commitId);
  }
  if (repo.head?.mode === 'detached') {
    ids.add(repo.head.commitId);
  }
  return [...ids];
}

function claimLane(reservations: (ObjectId | null)[], commitId: ObjectId): number {
  const reserved = reservations.indexOf(commitId);
  if (reserved !== -1) {
    return reserved;
  }
  return claimFreshLane(reservations);
}

function claimFreshLane(reservations: (ObjectId | null)[]): number {
  for (let i = 0; i < reservations.length; i++) {
    if (reservations[i] === null || reservations[i] === undefined) {
      reservations[i] = null;
      return i;
    }
  }
  reservations.push(null);
  return reservations.length - 1;
}

function laneToX(lane: number): number {
  return LAYOUT_CONSTANTS.paddingX + lane * LAYOUT_CONSTANTS.laneWidth;
}

function rowToY(row: number): number {
  return LAYOUT_CONSTANTS.paddingY + row * LAYOUT_CONSTANTS.rowHeight;
}

/**
 * Re-exported so consumers can find a commit's positioned counterpart
 * without re-traversing the layout array.
 */
export function indexLayoutByCommitId(
  layout: RepositoryLayout,
): ReadonlyMap<ObjectId, PositionedCommit> {
  const map = new Map<ObjectId, PositionedCommit>();
  for (const node of layout.nodes) {
    map.set(node.commit.id, node);
  }
  return map;
}

/**
 * Compose an SVG cubic-bezier path string from a parent/child edge. The
 * control points bias the curve toward the lane the edge primarily lives
 * in so first-parent edges stay vertical and merge edges sweep cleanly.
 */
export function edgePath(edge: PositionedEdge): string {
  const { fromX, fromY, toX, toY } = edge;
  if (fromX === toX) {
    return `M ${fromX} ${fromY} L ${toX} ${toY}`;
  }
  const midY = (fromY + toY) / 2;
  const c1x = fromX;
  const c1y = midY;
  const c2x = toX;
  const c2y = midY;
  return `M ${fromX} ${fromY} C ${c1x} ${c1y} ${c2x} ${c2y} ${toX} ${toY}`;
}

export function laneColor(lane: number): string {
  const palette = [
    '#6e99ff',
    '#2dd4bf',
    '#c084fc',
    '#f4b740',
    '#ff5c75',
    '#4aaaff',
    '#2ed47a',
    '#f97316',
  ];
  const fallback = palette[0] ?? '#6e99ff';
  return palette[lane % palette.length] ?? fallback;
}

export type { CommitObject };
