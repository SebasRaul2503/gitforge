import type { CommitObject, ObjectId, Repository } from '../models';
import { isCommitObject } from './guards';

/**
 * Look up a commit by id, asserting that the id resolves to a commit
 * object (and not, for instance, a tree or blob with the same hash).
 * Returns null when the commit is not present.
 */
export function getCommit(repo: Repository, id: ObjectId): CommitObject | null {
  const object = repo.objects.get(id);
  if (!object || !isCommitObject(object)) {
    return null;
  }
  return object;
}

/**
 * Walk all ancestors of a starting commit (inclusive), in breadth-first
 * order. Visits each commit at most once even if reachable through
 * multiple parents (merge history).
 *
 * Cycle-safe: a `seen` set guards against pathological graphs the user
 * could construct through repeated rebase/reset operations.
 */
export function* walkAncestors(
  repo: Repository,
  start: ObjectId,
): Generator<CommitObject, void, void> {
  const seen = new Set<ObjectId>();
  const queue: ObjectId[] = [start];

  while (queue.length > 0) {
    const next = queue.shift();
    if (next === undefined || seen.has(next)) {
      continue;
    }
    seen.add(next);
    const commit = getCommit(repo, next);
    if (!commit) {
      continue;
    }
    yield commit;
    for (const parent of commit.parentIds) {
      if (!seen.has(parent)) {
        queue.push(parent);
      }
    }
  }
}

export function collectAncestorIds(repo: Repository, start: ObjectId): Set<ObjectId> {
  const ids = new Set<ObjectId>();
  for (const commit of walkAncestors(repo, start)) {
    ids.add(commit.id);
  }
  return ids;
}

/**
 * Find the merge base of two commits — the most recent common ancestor.
 *
 * Algorithm: collect the full ancestor set of `a`, then walk `b`'s
 * ancestors breadth-first; the first ancestor of `b` that appears in
 * `a`'s set is the merge base. This is the classic "best common ancestor"
 * heuristic and is exact for the typical graphs the simulator produces.
 *
 * Returns null when the two commits have no common ancestor (independent
 * root commits — possible if the user crafts orphan branches).
 */
export function findMergeBase(repo: Repository, a: ObjectId, b: ObjectId): ObjectId | null {
  if (a === b) {
    return a;
  }
  const ancestorsOfA = collectAncestorIds(repo, a);
  for (const commit of walkAncestors(repo, b)) {
    if (ancestorsOfA.has(commit.id)) {
      return commit.id;
    }
  }
  return null;
}

/**
 * Test whether `descendant` is reachable from `ancestor` by walking
 * forwards through child pointers. Internally this is implemented as a
 * backwards walk from `descendant` — equivalent, and avoids needing to
 * pre-compute a children index.
 */
export function isAncestor(repo: Repository, ancestor: ObjectId, descendant: ObjectId): boolean {
  if (ancestor === descendant) {
    return true;
  }
  for (const commit of walkAncestors(repo, descendant)) {
    if (commit.id === ancestor) {
      return true;
    }
  }
  return false;
}

/**
 * Topological order: every commit appears *after* all of its parents.
 * Returns the linear order needed by graph layout and history rendering.
 */
export function topologicalOrder(repo: Repository, heads: readonly ObjectId[]): CommitObject[] {
  const indegree = new Map<ObjectId, number>();
  const children = new Map<ObjectId, ObjectId[]>();
  const commits = new Map<ObjectId, CommitObject>();

  const seedQueue: ObjectId[] = [...heads];
  while (seedQueue.length > 0) {
    const next = seedQueue.shift();
    if (next === undefined || commits.has(next)) continue;
    const commit = getCommit(repo, next);
    if (!commit) continue;
    commits.set(commit.id, commit);
    indegree.set(commit.id, commit.parentIds.length);
    for (const parent of commit.parentIds) {
      const list = children.get(parent) ?? [];
      list.push(commit.id);
      children.set(parent, list);
      seedQueue.push(parent);
    }
  }

  const ready: ObjectId[] = [];
  for (const [id, deg] of indegree) {
    if (deg === 0) ready.push(id);
  }

  const ordered: CommitObject[] = [];
  while (ready.length > 0) {
    const id = ready.shift();
    if (id === undefined) break;
    const commit = commits.get(id);
    if (!commit) continue;
    ordered.push(commit);
    for (const child of children.get(id) ?? []) {
      const remaining = (indegree.get(child) ?? 0) - 1;
      indegree.set(child, remaining);
      if (remaining === 0) ready.push(child);
    }
  }
  return ordered;
}

/**
 * Resolve the commit HEAD currently points at, following the branch ref
 * for an attached HEAD and reading the id directly for a detached HEAD.
 * Returns null when the repository has no HEAD (just-initialised).
 */
export function resolveHead(repo: Repository): CommitObject | null {
  if (!repo.head) return null;
  if (repo.head.mode === 'attached') {
    const branch = repo.branches.get(repo.head.branchName);
    if (!branch) return null;
    return getCommit(repo, branch.commitId);
  }
  return getCommit(repo, repo.head.commitId);
}

/**
 * Find every branch whose tip is the given commit.
 */
export function branchesAt(repo: Repository, id: ObjectId): string[] {
  const names: string[] = [];
  for (const branch of repo.branches.values()) {
    if (branch.commitId === id) {
      names.push(branch.name);
    }
  }
  return names.sort();
}
