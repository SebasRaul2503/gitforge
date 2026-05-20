import type {
  BlobObject,
  CommitObject,
  ObjectId,
  Repository,
  TreeEntry,
  TreeObject,
} from '../models';
import { isBlobObject, isTreeObject } from '../utils/guards';

export interface ResolvedTreeEntry {
  readonly entry: TreeEntry;
  readonly path: string;
  readonly object: TreeObject | BlobObject | null;
}

/**
 * Walk a commit's tree depth-first, yielding every path along with the
 * resolved git object behind it. The inspector uses this to present the
 * full filesystem snapshot represented by a commit.
 */
export function* enumerateTree(
  repo: Repository,
  rootTreeId: ObjectId,
  prefix = '',
): Generator<ResolvedTreeEntry, void, void> {
  const tree = repo.objects.get(rootTreeId);
  if (!tree || !isTreeObject(tree)) return;
  for (const entry of tree.entries) {
    const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    const object = repo.objects.get(entry.objectId) ?? null;
    if (object && (isBlobObject(object) || isTreeObject(object))) {
      yield { entry, path: fullPath, object };
    } else {
      yield { entry, path: fullPath, object: null };
    }
    if (entry.type === 'tree') {
      yield* enumerateTree(repo, entry.objectId, fullPath);
    }
  }
}

export function collectBlobsForCommit(
  repo: Repository,
  commit: CommitObject,
): readonly { readonly path: string; readonly blob: BlobObject }[] {
  const result: { readonly path: string; readonly blob: BlobObject }[] = [];
  for (const item of enumerateTree(repo, commit.treeId)) {
    if (item.object && isBlobObject(item.object)) {
      result.push({ path: item.path, blob: item.object });
    }
  }
  return result;
}

export function findRefsPointingAt(repo: Repository, id: ObjectId): readonly string[] {
  const labels: string[] = [];
  for (const branch of repo.branches.values()) {
    if (branch.commitId === id) labels.push(`refs/heads/${branch.name}`);
  }
  if (repo.head?.mode === 'attached') {
    const branch = repo.branches.get(repo.head.branchName);
    if (branch?.commitId === id) labels.push('HEAD');
  } else if (repo.head?.mode === 'detached' && repo.head.commitId === id) {
    labels.push('HEAD (detached)');
  }
  return labels;
}

/**
 * Render a commit as the kind of "raw" object git stores on disk. Real
 * git stores zlib-compressed blobs; we render a human-readable text
 * version that mirrors `git cat-file -p`.
 */
export function renderCommitRaw(commit: CommitObject): string {
  const parents = commit.parentIds.map((p) => `parent ${p}`).join('\n');
  const lines = [
    `tree ${commit.treeId}`,
    parents,
    `author ${commit.author.name} <${commit.author.email}> ${new Date(commit.author.timestamp).toISOString()}`,
    `committer ${commit.committer.name} <${commit.committer.email}> ${new Date(commit.committer.timestamp).toISOString()}`,
    '',
    commit.message,
  ].filter((line) => line.length > 0 || line === '');
  return lines.join('\n');
}

export function renderTreeRaw(tree: TreeObject): string {
  return tree.entries
    .map((e) => `${e.mode} ${e.type} ${e.objectId}\t${e.name}`)
    .join('\n');
}

export function describeFileMode(mode: TreeEntry['mode']): string {
  switch (mode) {
    case '100644':
      return 'regular file';
    case '100755':
      return 'executable file';
    case '040000':
      return 'subdirectory';
  }
}
