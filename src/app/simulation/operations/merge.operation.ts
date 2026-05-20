import type {
  Author,
  BranchReference,
  MergeOperation,
  ObjectId,
  Repository,
} from '../../models';
import { shortenId } from '../../models/object-id';
import { findMergeBase, getCommit, isAncestor } from '../../utils/graph-traversal';
import { isTreeObject } from '../../utils/guards';
import { createCommit, createTreeFromFiles, withObjects } from '../factories';
import { type OperationResult, ok, stdout, note, error, stderr } from './shared';

const SIMULATED_AUTHOR: Omit<Author, 'timestamp'> = {
  name: 'gitforge',
  email: 'you@gitforge.local',
};

/**
 * `git merge <target>` — integrate another branch (or commit) into the
 * current branch. Three outcomes:
 *
 *   1. "already up-to-date" — target is an ancestor of HEAD; nothing to
 *      do, returns ok with an explanatory log.
 *   2. fast-forward — HEAD is an ancestor of target; the current branch
 *      pointer simply advances and HEAD comes along.
 *   3. true merge — neither is an ancestor; merge base is computed,
 *      trees are merged file-by-file (with content-based conflict
 *      detection), and a new commit with TWO parents is minted.
 *
 * Detached HEAD merges are refused — the documented git behaviour is
 * confusing for new users and not the point of this educational tool.
 */
export function gitMerge(
  repo: Repository,
  target: string,
  now: () => number = Date.now,
): OperationResult {
  if (!repo.head) {
    return error('cannot merge: HEAD is unborn', 'create a commit first');
  }
  if (repo.head.mode === 'detached') {
    return error(
      'cannot merge into a detached HEAD',
      'attach to a branch first, e.g. "git checkout -b temp"',
    );
  }
  const currentBranchName = repo.head.branchName;
  const currentBranch = repo.branches.get(currentBranchName);
  if (!currentBranch) {
    return error(`current branch "${currentBranchName}" is missing from the ref store`);
  }
  const targetBranch = repo.branches.get(target);
  const targetCommitId: ObjectId | null = targetBranch
    ? targetBranch.commitId
    : isAcceptableCommitId(repo, target)
      ? (target as ObjectId)
      : null;
  if (!targetCommitId) {
    return error(`merge target "${target}" is not a known branch or commit`);
  }
  if (targetCommitId === currentBranch.commitId) {
    return ok({
      repository: repo,
      logLines: [stdout(`Already up to date with ${shortenId(targetCommitId)}.`)],
      narrative: ['No work to do — the current branch and the target point at the same commit.'],
      createdObjects: [],
      warnings: [],
    });
  }

  const ours = currentBranch.commitId;
  const theirs = targetCommitId;

  if (isAncestor(repo, theirs, ours)) {
    return ok({
      repository: repo,
      logLines: [stdout(`Already up to date — ${shortenId(theirs)} is reachable from ${shortenId(ours)}.`)],
      narrative: ['The target is already in our history; merging it would be a no-op.'],
      createdObjects: [],
      warnings: [],
    });
  }

  const fastForward = isAncestor(repo, ours, theirs);
  const mergeBase = findMergeBase(repo, ours, theirs);

  if (fastForward) {
    const movedBranch: BranchReference = { ...currentBranch, commitId: theirs };
    const branches = new Map(repo.branches);
    branches.set(movedBranch.name, movedBranch);
    const targetCommit = getCommit(repo, theirs);
    const files = targetCommit ? materialiseTreeAsFiles(repo, targetCommit.treeId) : new Map();
    const op: MergeOperation = {
      type: 'merge',
      id: `merge-${now()}`,
      baseCommitId: ours,
      oursCommitId: ours,
      theirsCommitId: theirs,
      mergeCommitId: null,
      fastForward: true,
      conflicts: [],
      timestamp: now(),
    };
    const next: Repository = {
      ...repo,
      branches,
      workingDirectory: { entries: files },
      stagingArea: { entries: new Map(files) },
      operations: [...repo.operations, op],
    };
    return ok({
      repository: next,
      logLines: [
        stdout(`Updating ${shortenId(ours)}..${shortenId(theirs)}`),
        stdout(`Fast-forward — ${currentBranchName} now points at ${shortenId(theirs)}.`),
      ],
      narrative: [
        'Because HEAD is strictly behind the target, no merge commit is necessary.',
        `Git just moves the branch pointer forward: refs/heads/${currentBranchName} ← ${shortenId(theirs)}.`,
        'History stays linear — this is the same shape a single new commit would produce.',
      ],
      createdObjects: [],
      warnings: [],
    });
  }

  if (mergeBase === null) {
    return error(
      `refusing to merge unrelated histories of ${shortenId(theirs)}`,
      'GitForge does not implement --allow-unrelated-histories',
    );
  }

  // True three-way merge.
  const baseCommit = getCommit(repo, mergeBase);
  const oursCommit = getCommit(repo, ours);
  const theirsCommit = getCommit(repo, theirs);
  if (!baseCommit || !oursCommit || !theirsCommit) {
    return error('failed to resolve commits required for merge');
  }

  const baseFiles = materialiseTreeAsFiles(repo, baseCommit.treeId);
  const oursFiles = materialiseTreeAsFiles(repo, oursCommit.treeId);
  const theirsFiles = materialiseTreeAsFiles(repo, theirsCommit.treeId);

  const { merged, conflicts } = mergeFileSets(baseFiles, oursFiles, theirsFiles);

  const tree = createTreeFromFiles(merged);
  let nextRepo = withObjects(
    repo,
    tree.root,
    ...tree.trees.filter((t) => t.id !== tree.root.id),
    ...tree.blobs,
  );
  const author: Author = { ...SIMULATED_AUTHOR, timestamp: now() };
  const message =
    conflicts.length > 0
      ? `merge: ${target} into ${currentBranchName} (${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'} resolved with --ours)`
      : `merge: ${target} into ${currentBranchName}`;

  const mergeCommit = createCommit({
    treeId: tree.root.id,
    parentIds: [ours, theirs],
    author,
    message,
  });
  nextRepo = withObjects(nextRepo, mergeCommit);

  const movedBranch: BranchReference = { ...currentBranch, commitId: mergeCommit.id };
  const branches = new Map(nextRepo.branches);
  branches.set(movedBranch.name, movedBranch);

  const op: MergeOperation = {
    type: 'merge',
    id: `merge-${now()}`,
    baseCommitId: mergeBase,
    oursCommitId: ours,
    theirsCommitId: theirs,
    mergeCommitId: mergeCommit.id,
    fastForward: false,
    conflicts,
    timestamp: now(),
  };

  const next: Repository = {
    ...nextRepo,
    branches,
    workingDirectory: { entries: new Map(merged) },
    stagingArea: { entries: new Map(merged) },
    operations: [...repo.operations, op],
  };

  const createdObjects = [
    mergeCommit.id,
    tree.root.id,
    ...tree.trees.filter((t) => t.id !== tree.root.id).map((t) => t.id),
    ...tree.blobs.map((b) => b.id),
  ];

  const logLines = [
    stdout(`Merging ${shortenId(theirs)} (${target}) into ${currentBranchName} at ${shortenId(ours)}`),
    stdout(`Merge base: ${shortenId(mergeBase)}`),
    stdout(`Merge commit ${shortenId(mergeCommit.id)} created with 2 parents.`),
    note(`# ${currentBranchName} → ${shortenId(mergeCommit.id)}`),
  ];
  if (conflicts.length > 0) {
    logLines.push(
      stderr(`Conflicts auto-resolved with --ours strategy:`),
      ...conflicts.map((path) => stderr(`  ${path}`)),
    );
  }

  return ok({
    repository: next,
    logLines,
    narrative: [
      `Merge base: ${shortenId(mergeBase)} — the most recent commit on both branches.`,
      `Three-way file merge over ${baseFiles.size + oursFiles.size + theirsFiles.size} candidate paths produced ${tree.blobs.length} blob(s) in the new tree.`,
      `New commit ${shortenId(mergeCommit.id)} has two parents: ours=${shortenId(ours)} and theirs=${shortenId(theirs)}.`,
      `refs/heads/${currentBranchName} now points at ${shortenId(mergeCommit.id)}; HEAD followed it forward.`,
      conflicts.length > 0
        ? `${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'} were resolved by preferring "ours" — the educational simulator never blocks the merge, but real git would pause for manual fixes.`
        : 'Every diverging change applied cleanly — no manual conflict resolution was needed.',
    ],
    createdObjects,
    warnings: conflicts.length > 0 ? [`Auto-resolved ${conflicts.length} conflict path(s) with --ours.`] : [],
  });
}

function isAcceptableCommitId(repo: Repository, value: string): boolean {
  if (!/^[0-9a-f]{12}$/.test(value)) return false;
  return repo.objects.has(value as ObjectId);
}

function materialiseTreeAsFiles(repo: Repository, treeId: ObjectId): Map<string, string> {
  const entries = new Map<string, string>();
  const visit = (id: ObjectId, prefix: string): void => {
    const obj = repo.objects.get(id);
    if (!obj || !isTreeObject(obj)) return;
    for (const entry of obj.entries) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.type === 'tree') {
        visit(entry.objectId, path);
      } else {
        const blob = repo.objects.get(entry.objectId);
        if (blob && blob.type === 'blob') entries.set(path, blob.content);
      }
    }
  };
  visit(treeId, '');
  return entries;
}

interface MergeFilesResult {
  readonly merged: Map<string, string>;
  readonly conflicts: readonly string[];
}

/**
 * Three-way merge of file maps. The algorithm is intentionally simple
 * (line-level diff is out of scope for an educational simulator) but
 * correct for typical demonstrations:
 *
 *   - if ours === theirs            → take that content (no change)
 *   - if ours === base              → take theirs (only they changed)
 *   - if theirs === base            → take ours   (only we changed)
 *   - both changed differently      → CONFLICT; default to "ours"
 *
 * Deletions vs. modifications: if one side deletes and the other
 * modifies, that counts as a conflict; "ours" wins.
 */
function mergeFileSets(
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
    if (o !== undefined) merged.set(path, o);
  }

  return { merged, conflicts };
}
