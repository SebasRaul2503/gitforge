import type {
  Author,
  BranchReference,
  CommitObject,
  ObjectId,
  RebaseOperation,
  Repository,
} from '../../models';
import { shortenId } from '../../models/object-id';
import { findMergeBase, getCommit, isAncestor, walkAncestors } from '../../utils/graph-traversal';
import { isMergeCommit, isTreeObject } from '../../utils/guards';
import { createCommit, createTreeFromFiles, withObjects } from '../factories';
import { type OperationResult, ok, stdout, note, error, stderr } from './shared';

/**
 * `git rebase <onto>` — replay every commit reachable from HEAD but not
 * reachable from <onto>, on top of <onto>, producing fresh commit ids.
 *
 * Replay strategy: for each commit `c` (oldest first), perform a tree
 * three-way merge with base = c's original parent's tree, ours = the
 * current new-base's tree, theirs = c's tree. The merged tree becomes
 * the new commit's tree; the new commit's parent is whatever we just
 * produced; the author is preserved, the committer timestamp is bumped,
 * and a per-iteration nonce guarantees a fresh content hash even when
 * the inputs are otherwise identical.
 *
 * Conflicts are auto-resolved with --theirs so the replayed work
 * survives; the conflict list is reported.
 *
 * Merge commits are skipped (with a warning) — supporting --rebase-merges
 * is beyond the educational remit here.
 */
export function gitRebase(
  repo: Repository,
  onto: string,
  now: () => number = Date.now,
): OperationResult {
  if (!repo.head) {
    return error('cannot rebase: HEAD is unborn');
  }
  if (repo.head.mode === 'detached') {
    return error('cannot rebase from a detached HEAD', 'attach to a branch first');
  }
  const currentBranchName = repo.head.branchName;
  const currentBranch = repo.branches.get(currentBranchName);
  if (!currentBranch) {
    return error(`current branch "${currentBranchName}" is missing from the ref store`);
  }
  const ontoBranch = repo.branches.get(onto);
  const ontoCommitId: ObjectId | null = ontoBranch
    ? ontoBranch.commitId
    : isAcceptableCommitId(repo, onto)
      ? (onto as ObjectId)
      : null;
  if (!ontoCommitId) {
    return error(`rebase target "${onto}" is not a known branch or commit`);
  }

  const headId = currentBranch.commitId;
  if (headId === ontoCommitId) {
    return ok({
      repository: repo,
      logLines: [stdout(`Current branch ${currentBranchName} is already at ${shortenId(ontoCommitId)}.`)],
      narrative: [],
      createdObjects: [],
      warnings: [],
    });
  }
  if (isAncestor(repo, headId, ontoCommitId)) {
    return ok({
      repository: repo,
      logLines: [stdout(`Already on top — every commit in ${currentBranchName} is reachable from ${shortenId(ontoCommitId)}.`)],
      narrative: [],
      createdObjects: [],
      warnings: [],
    });
  }

  const mergeBase = findMergeBase(repo, headId, ontoCommitId);
  if (!mergeBase) {
    return error(
      'cannot rebase: histories are unrelated',
      'rebase requires the branches to share at least one common ancestor',
    );
  }

  const toReplay = collectCommitsBetween(repo, mergeBase, headId);
  if (toReplay.length === 0) {
    return ok({
      repository: repo,
      logLines: [stdout('Nothing to do — no commits to replay.')],
      narrative: [],
      createdObjects: [],
      warnings: [],
    });
  }

  const skipped: ObjectId[] = [];
  const linear = toReplay.filter((c) => {
    if (isMergeCommit(c)) {
      skipped.push(c.id);
      return false;
    }
    return true;
  });

  let baseCommitId: ObjectId = ontoCommitId;
  let nextRepo = repo;
  const allConflicts: Array<{ readonly commit: ObjectId; readonly paths: readonly string[] }> = [];
  const created: ObjectId[] = [];
  const resultCommitIds: ObjectId[] = [];

  for (let i = 0; i < linear.length; i++) {
    const c = linear[i];
    if (c === undefined) continue;
    const originalParentId = c.parentIds[0] ?? null;
    const baseFiles = originalParentId
      ? materialiseTreeAsFiles(nextRepo, requireCommit(nextRepo, originalParentId).treeId)
      : new Map<string, string>();
    const oursFiles = materialiseTreeAsFiles(
      nextRepo,
      requireCommit(nextRepo, baseCommitId).treeId,
    );
    const theirsFiles = materialiseTreeAsFiles(nextRepo, c.treeId);
    const { merged, conflicts } = threeWayPreferTheirs(baseFiles, oursFiles, theirsFiles);

    if (conflicts.length > 0) {
      allConflicts.push({ commit: c.id, paths: conflicts });
    }

    const tree = createTreeFromFiles(merged);
    nextRepo = withObjects(
      nextRepo,
      tree.root,
      ...tree.trees.filter((t) => t.id !== tree.root.id),
      ...tree.blobs,
    );
    const committer: Author = { ...c.author, timestamp: now() + i };
    const replayed = createCommit({
      treeId: tree.root.id,
      parentIds: [baseCommitId],
      author: c.author,
      committer,
      message: c.message,
      nonce: `rebase-${now()}-${i}`,
    });
    nextRepo = withObjects(nextRepo, replayed);
    created.push(
      replayed.id,
      tree.root.id,
      ...tree.trees.filter((t) => t.id !== tree.root.id).map((t) => t.id),
      ...tree.blobs.map((b) => b.id),
    );
    resultCommitIds.push(replayed.id);
    baseCommitId = replayed.id;
  }

  if (resultCommitIds.length === 0) {
    return error('rebase produced no commits — every input was a merge commit');
  }

  const movedBranch: BranchReference = { ...currentBranch, commitId: baseCommitId };
  const branches = new Map(nextRepo.branches);
  branches.set(movedBranch.name, movedBranch);
  const finalCommit = requireCommit(nextRepo, baseCommitId);
  const finalFiles = materialiseTreeAsFiles(nextRepo, finalCommit.treeId);

  const op: RebaseOperation = {
    type: 'rebase',
    id: `rebase-${now()}`,
    ontoCommitId,
    upstreamCommitId: mergeBase,
    replayedCommitIds: linear.map((c) => c.id),
    resultCommitIds,
    timestamp: now(),
  };

  const next: Repository = {
    ...nextRepo,
    branches,
    workingDirectory: { entries: new Map(finalFiles) },
    stagingArea: { entries: new Map(finalFiles) },
    operations: [...repo.operations, op],
  };

  const logLines = [
    stdout(`Rebasing ${currentBranchName} onto ${shortenId(ontoCommitId)} (${onto})`),
    stdout(`Replayed ${resultCommitIds.length} commit(s):`),
    ...resultCommitIds.map((id, i) =>
      stdout(`  ${i + 1}. ${shortenId(linear[i]?.id ?? id)} → ${shortenId(id)}`),
    ),
    note(`# ${currentBranchName} → ${shortenId(baseCommitId)}`),
  ];
  if (skipped.length > 0) {
    logLines.push(
      stderr(`Skipped ${skipped.length} merge commit(s): ${skipped.map(shortenId).join(', ')}`),
    );
  }
  if (allConflicts.length > 0) {
    logLines.push(stderr('Conflicts auto-resolved with --theirs:'));
    for (const { commit, paths } of allConflicts) {
      logLines.push(stderr(`  during ${shortenId(commit)}: ${paths.join(', ')}`));
    }
  }

  return ok({
    repository: next,
    logLines,
    narrative: [
      `Merge base: ${shortenId(mergeBase)} — anything older than this lives on both sides.`,
      `Commits to replay (oldest first): ${linear.map((c) => shortenId(c.id)).join(' → ')}.`,
      `Each commit was re-applied on top of the new base, producing a brand new commit id (history is being rewritten — that\'s why the ids change).`,
      `refs/heads/${currentBranchName} now points at ${shortenId(baseCommitId)}; the old commits remain in the object database but are unreachable from any branch.`,
      ...(skipped.length > 0
        ? [`${skipped.length} merge commit(s) were skipped — GitForge does not implement --rebase-merges.`]
        : []),
      ...(allConflicts.length > 0
        ? [`Auto-resolved ${allConflicts.length} conflicting step(s) by preferring the replayed commit's content (--theirs).`]
        : []),
    ],
    createdObjects: created,
    warnings: skipped.length > 0
      ? [`${skipped.length} merge commit(s) were skipped during rebase`]
      : [],
  });
}

function isAcceptableCommitId(repo: Repository, value: string): boolean {
  if (!/^[0-9a-f]{12}$/.test(value)) return false;
  return repo.objects.has(value as ObjectId);
}

function requireCommit(repo: Repository, id: ObjectId): CommitObject {
  const commit = getCommit(repo, id);
  if (!commit) {
    throw new Error(`commit ${id} missing during rebase`);
  }
  return commit;
}

function materialiseTreeAsFiles(repo: Repository, treeId: ObjectId): Map<string, string> {
  const entries = new Map<string, string>();
  const visit = (id: ObjectId, prefix: string): void => {
    const obj = repo.objects.get(id);
    if (!obj || !isTreeObject(obj)) return;
    for (const entry of obj.entries) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.type === 'tree') visit(entry.objectId, path);
      else {
        const blob = repo.objects.get(entry.objectId);
        if (blob && blob.type === 'blob') entries.set(path, blob.content);
      }
    }
  };
  visit(treeId, '');
  return entries;
}

function collectCommitsBetween(
  repo: Repository,
  base: ObjectId,
  head: ObjectId,
): readonly CommitObject[] {
  const inHead: CommitObject[] = [];
  const seen = new Set<ObjectId>();
  for (const commit of walkAncestors(repo, head)) {
    if (commit.id === base) break;
    if (seen.has(commit.id)) continue;
    seen.add(commit.id);
    inHead.push(commit);
  }
  // walkAncestors yields newest-first; rebase replays oldest-first
  return inHead.reverse();
}

interface MergeFilesResult {
  readonly merged: Map<string, string>;
  readonly conflicts: readonly string[];
}

function threeWayPreferTheirs(
  base: ReadonlyMap<string, string>,
  ours: ReadonlyMap<string, string>,
  theirs: ReadonlyMap<string, string>,
): MergeFilesResult {
  const merged = new Map<string, string>();
  const conflicts: string[] = [];
  const allPaths = new Set<string>([...base.keys(), ...ours.keys(), ...theirs.keys()]);

  for (const path of allPaths) {
    const b = base.get(path);
    const o = ours.get(path);
    const t = theirs.get(path);
    if (o === t) {
      if (o !== undefined) merged.set(path, o);
      continue;
    }
    if (b === o) {
      if (t !== undefined) merged.set(path, t);
      continue;
    }
    if (b === t) {
      if (o !== undefined) merged.set(path, o);
      continue;
    }
    conflicts.push(path);
    if (t !== undefined) merged.set(path, t);
  }
  return { merged, conflicts };
}
