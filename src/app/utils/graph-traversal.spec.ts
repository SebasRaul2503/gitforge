import { beforeEach, describe, expect, it } from 'vitest';
import type { CommitObject, ObjectId, Repository } from '../models';
import {
  branchesAt,
  collectAncestorIds,
  findMergeBase,
  getCommit,
  isAncestor,
  resolveHead,
  topologicalOrder,
  walkAncestors,
} from './graph-traversal';
import {
  createBranch,
  createCommit,
  createEmptyRepository,
  createTreeFromFiles,
  withObjects,
} from '../simulation/factories';

interface BuiltRepo {
  readonly repo: Repository;
  readonly commits: ReadonlyMap<string, CommitObject>;
}

/** Build a small repository purely from labels — keeps tests readable. */
function buildLinearRepo(labels: readonly string[]): BuiltRepo {
  let repo = createEmptyRepository();
  const commits = new Map<string, CommitObject>();
  let parentId: ObjectId | null = null;
  for (const label of labels) {
    const tree = createTreeFromFiles(new Map([[`${label}.txt`, label]]));
    repo = withObjects(
      repo,
      tree.root,
      ...tree.trees.filter((t) => t.id !== tree.root.id),
      ...tree.blobs,
    );
    const commit = createCommit({
      treeId: tree.root.id,
      parentIds: parentId ? [parentId] : [],
      author: { name: 'a', email: 'a@a', timestamp: 1 },
      message: label,
      nonce: label,
    });
    repo = withObjects(repo, commit);
    commits.set(label, commit);
    parentId = commit.id;
  }
  return { repo, commits };
}

describe('walkAncestors / collectAncestorIds', () => {
  it('walks linear history newest → oldest, inclusive of the start', () => {
    const { repo, commits } = buildLinearRepo(['a', 'b', 'c']);
    const labels = [...walkAncestors(repo, commits.get('c')!.id)].map((c) => c.message);
    expect(labels).toEqual(['c', 'b', 'a']);
  });

  it('visits each commit once when ancestors converge (merge history)', () => {
    let repo = createEmptyRepository();
    const tree = createTreeFromFiles(new Map([['f.txt', 'x']]));
    repo = withObjects(repo, tree.root, ...tree.blobs);
    const a = createCommit({ treeId: tree.root.id, parentIds: [], author: { name: 'a', email: 'a', timestamp: 1 }, message: 'a', nonce: 'a' });
    repo = withObjects(repo, a);
    const b = createCommit({ treeId: tree.root.id, parentIds: [a.id], author: { name: 'a', email: 'a', timestamp: 2 }, message: 'b', nonce: 'b' });
    repo = withObjects(repo, b);
    const c = createCommit({ treeId: tree.root.id, parentIds: [a.id], author: { name: 'a', email: 'a', timestamp: 3 }, message: 'c', nonce: 'c' });
    repo = withObjects(repo, c);
    const m = createCommit({ treeId: tree.root.id, parentIds: [b.id, c.id], author: { name: 'a', email: 'a', timestamp: 4 }, message: 'm', nonce: 'm' });
    repo = withObjects(repo, m);

    const visited = [...walkAncestors(repo, m.id)].map((c) => c.id);
    expect(visited.length).toBe(4);
    expect(new Set(visited).size).toBe(4); // no duplicates
  });

  it('returns an empty set when the start commit is missing', () => {
    const repo = createEmptyRepository();
    expect(collectAncestorIds(repo, 'deadbeef0000' as ObjectId).size).toBe(0);
  });
});

describe('findMergeBase', () => {
  it('returns the start commit when both ids are equal', () => {
    const { repo, commits } = buildLinearRepo(['a', 'b']);
    expect(findMergeBase(repo, commits.get('b')!.id, commits.get('b')!.id)).toBe(commits.get('b')!.id);
  });

  it('returns the fork point of two divergent histories', () => {
    let repo = createEmptyRepository();
    const t = createTreeFromFiles(new Map([['f', 'x']]));
    repo = withObjects(repo, t.root, ...t.blobs);
    const a = createCommit({ treeId: t.root.id, parentIds: [], author: { name: 'a', email: 'a', timestamp: 1 }, message: 'a', nonce: 'a' });
    repo = withObjects(repo, a);
    const b = createCommit({ treeId: t.root.id, parentIds: [a.id], author: { name: 'a', email: 'a', timestamp: 2 }, message: 'b', nonce: 'b' });
    repo = withObjects(repo, b);
    const c = createCommit({ treeId: t.root.id, parentIds: [a.id], author: { name: 'a', email: 'a', timestamp: 3 }, message: 'c', nonce: 'c' });
    repo = withObjects(repo, c);

    expect(findMergeBase(repo, b.id, c.id)).toBe(a.id);
  });

  it('returns null when histories share no common ancestor', () => {
    let repo = createEmptyRepository();
    const t1 = createTreeFromFiles(new Map([['a', 'a']]));
    const t2 = createTreeFromFiles(new Map([['b', 'b']]));
    repo = withObjects(repo, t1.root, ...t1.blobs, t2.root, ...t2.blobs);
    const a = createCommit({ treeId: t1.root.id, parentIds: [], author: { name: 'a', email: 'a', timestamp: 1 }, message: 'a', nonce: 'a' });
    const b = createCommit({ treeId: t2.root.id, parentIds: [], author: { name: 'a', email: 'a', timestamp: 1 }, message: 'b', nonce: 'b' });
    repo = withObjects(repo, a, b);
    expect(findMergeBase(repo, a.id, b.id)).toBeNull();
  });
});

describe('isAncestor / topologicalOrder', () => {
  it('isAncestor reports true for self and reachable ancestors', () => {
    const { repo, commits } = buildLinearRepo(['a', 'b', 'c']);
    expect(isAncestor(repo, commits.get('a')!.id, commits.get('c')!.id)).toBe(true);
    expect(isAncestor(repo, commits.get('c')!.id, commits.get('c')!.id)).toBe(true);
    expect(isAncestor(repo, commits.get('c')!.id, commits.get('a')!.id)).toBe(false);
  });

  it('topologicalOrder places parents before children', () => {
    const { repo, commits } = buildLinearRepo(['a', 'b', 'c']);
    const ordered = topologicalOrder(repo, [commits.get('c')!.id]).map((c) => c.message);
    expect(ordered.indexOf('a')).toBeLessThan(ordered.indexOf('b'));
    expect(ordered.indexOf('b')).toBeLessThan(ordered.indexOf('c'));
  });

  it('topologicalOrder handles empty inputs without throwing', () => {
    const repo = createEmptyRepository();
    expect(topologicalOrder(repo, []).length).toBe(0);
  });
});

describe('resolveHead / branchesAt', () => {
  let built: BuiltRepo;

  beforeEach(() => {
    built = buildLinearRepo(['a', 'b']);
  });

  it('resolves an attached HEAD through its branch ref', () => {
    const branch = createBranch('main', built.commits.get('b')!.id);
    const repo: Repository = {
      ...built.repo,
      branches: new Map([[branch.name, branch]]),
      head: { mode: 'attached', branchName: 'main' },
    };
    expect(resolveHead(repo)?.id).toBe(built.commits.get('b')!.id);
    expect(branchesAt(repo, built.commits.get('b')!.id)).toEqual(['main']);
  });

  it('resolves a detached HEAD directly', () => {
    const repo: Repository = {
      ...built.repo,
      head: { mode: 'detached', commitId: built.commits.get('a')!.id },
    };
    expect(resolveHead(repo)?.id).toBe(built.commits.get('a')!.id);
  });

  it('returns null when there is no HEAD', () => {
    expect(resolveHead(built.repo)).toBeNull();
  });

  it('getCommit returns null for non-commit object ids', () => {
    const blobId = [...built.repo.objects.values()].find((o) => o.type === 'blob')?.id;
    expect(blobId).toBeTruthy();
    expect(getCommit(built.repo, blobId!)).toBeNull();
  });
});
