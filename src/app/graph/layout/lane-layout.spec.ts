import { describe, expect, it } from 'vitest';
import { computeLaneLayout, indexLayoutByCommitId, edgePath, laneColor } from './lane-layout';
import type { Repository } from '../../models';
import {
  createBranch,
  createCommit,
  createEmptyRepository,
  createTreeFromFiles,
  withObjects,
} from '../../simulation/factories';

function buildBranchAndMerge(): Repository {
  let repo = createEmptyRepository();
  const tree = createTreeFromFiles(new Map([['x', 'x']]));
  repo = withObjects(repo, tree.root, ...tree.blobs);

  const author = { name: 'a', email: 'a', timestamp: 1 };
  const a = createCommit({ treeId: tree.root.id, parentIds: [], author, message: 'a', nonce: 'a' });
  repo = withObjects(repo, a);
  const b = createCommit({ treeId: tree.root.id, parentIds: [a.id], author, message: 'b', nonce: 'b' });
  repo = withObjects(repo, b);
  const f = createCommit({ treeId: tree.root.id, parentIds: [a.id], author, message: 'f', nonce: 'f' });
  repo = withObjects(repo, f);
  const m = createCommit({ treeId: tree.root.id, parentIds: [b.id, f.id], author, message: 'm', nonce: 'm' });
  repo = withObjects(repo, m);

  const main = createBranch('main', m.id);
  const feature = createBranch('feature', f.id);
  return {
    ...repo,
    branches: new Map([
      [main.name, main],
      [feature.name, feature],
    ]),
    head: { mode: 'attached', branchName: 'main' },
  };
}

describe('computeLaneLayout', () => {
  it('returns an empty layout for an empty repository', () => {
    const layout = computeLaneLayout(createEmptyRepository());
    expect(layout.nodes.length).toBe(0);
    expect(layout.edges.length).toBe(0);
  });

  it('lays out a branch-and-merge graph stably', () => {
    const repo = buildBranchAndMerge();
    const layout = computeLaneLayout(repo);
    expect(layout.nodes.length).toBe(4);
    expect(layout.edges.length).toBe(4); // b→a, f→a, m→b, m→f
    expect(layout.laneCount).toBeGreaterThanOrEqual(2);

    const byId = indexLayoutByCommitId(layout);
    expect(byId.size).toBe(4);
  });

  it('marks branch labels at the correct nodes', () => {
    const repo = buildBranchAndMerge();
    const layout = computeLaneLayout(repo);
    const branchNamesByLabel = layout.nodes
      .flatMap((n) => n.branches.map((b) => `${b}:${n.commit.message}`))
      .sort();
    expect(branchNamesByLabel).toEqual(['feature:f', 'main:m']);
  });

  it('flags HEAD nodes appropriately', () => {
    const repo = buildBranchAndMerge();
    const layout = computeLaneLayout(repo);
    const head = layout.nodes.find((n) => n.isHead);
    expect(head?.commit.message).toBe('m');
    expect(head?.isDetachedHead).toBe(false);
  });

  it('produces the same node ordering for identical input', () => {
    const a = computeLaneLayout(buildBranchAndMerge());
    const b = computeLaneLayout(buildBranchAndMerge());
    expect(a.nodes.map((n) => n.commit.id)).toEqual(b.nodes.map((n) => n.commit.id));
  });
});

describe('edgePath and laneColor', () => {
  it('returns a straight line when nodes share a lane', () => {
    const path = edgePath({
      id: 'a',
      childId: 'x' as never,
      parentId: 'y' as never,
      kind: 'first-parent',
      fromX: 10,
      fromY: 0,
      toX: 10,
      toY: 100,
      lane: 0,
    });
    expect(path.startsWith('M ')).toBe(true);
    expect(path).toContain('L ');
  });

  it('cycles laneColor through the palette', () => {
    expect(laneColor(0)).toBe(laneColor(8));
    expect(laneColor(0)).not.toBe(laneColor(1));
  });
});
