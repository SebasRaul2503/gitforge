import type { BranchReference, CommitObject, HeadReference, ObjectId, Repository } from '../../models';
import { shortenId } from '../../models/object-id';
import { getCommit, resolveHead } from '../../utils/graph-traversal';
import { isCommitObject, isTreeObject } from '../../utils/guards';
import { isValidObjectId } from '../../validators/object-id.validator';
import { type OperationResult, ok, stdout, note, error } from './shared';

export type ResetMode = 'soft' | 'mixed' | 'hard';

/**
 * `git reset [--soft|--mixed|--hard] <target>`.
 *
 * All three modes move HEAD (and the active branch, when attached) to
 * the target commit. They differ in what they touch besides HEAD:
 *
 *   - soft : HEAD only. Index + working dir untouched. Useful for
 *            rewriting the most recent commit while keeping all changes
 *            staged.
 *   - mixed: HEAD + index. Working dir untouched. The default.
 *   - hard : HEAD + index + working dir. Discards local changes; this
 *            is the only destructive form.
 *
 * Target resolution supports:
 *   - branch names                      ("main", "feature")
 *   - full 12-hex commit ids
 *   - relative refs                     ("HEAD", "HEAD~1", "HEAD~3")
 */
export function gitReset(
  repo: Repository,
  mode: ResetMode,
  target: string,
): OperationResult {
  const head = repo.head;
  if (!head) {
    return error('cannot reset: HEAD is unborn');
  }

  const resolved = resolveResetTarget(repo, target);
  if (!resolved) {
    return error(`reset target "${target}" did not resolve to a commit`);
  }
  const targetCommit = resolved;

  const branches = new Map(repo.branches);
  let nextHead: HeadReference;
  let attachedBranchName: string | null = null;
  let prevBranchTip: ObjectId | null = null;

  if (head.mode === 'attached') {
    const branch = branches.get(head.branchName);
    if (!branch) return error(`current branch "${head.branchName}" is missing`);
    prevBranchTip = branch.commitId;
    const moved: BranchReference = { ...branch, commitId: targetCommit.id };
    branches.set(moved.name, moved);
    attachedBranchName = head.branchName;
    nextHead = { mode: 'attached', branchName: head.branchName };
  } else {
    nextHead = { mode: 'detached', commitId: targetCommit.id };
  }

  let nextIndex = repo.stagingArea.entries;
  let nextWorkingDir = repo.workingDirectory.entries;

  if (mode === 'mixed' || mode === 'hard') {
    const targetFiles = materialiseTreeAsFiles(repo, targetCommit.treeId);
    nextIndex = new Map(targetFiles);
    if (mode === 'hard') {
      nextWorkingDir = new Map(targetFiles);
    }
  }

  const next: Repository = {
    ...repo,
    branches,
    head: nextHead,
    stagingArea: { entries: new Map(nextIndex) },
    workingDirectory: { entries: new Map(nextWorkingDir) },
  };

  const orphanWarning = attachedBranchName !== null && prevBranchTip !== null
    ? orphanCheck(next, prevBranchTip)
    : null;

  const logLines = [
    stdout(`HEAD is now at ${shortenId(targetCommit.id)}`),
    note(
      `# ${
        attachedBranchName
          ? `${attachedBranchName} → ${shortenId(targetCommit.id)} (was ${prevBranchTip ? shortenId(prevBranchTip) : '?'})`
          : `(detached) HEAD → ${shortenId(targetCommit.id)}`
      }`,
    ),
  ];
  if (mode === 'mixed' || mode === 'hard') {
    logLines.push(stdout(`Index rewritten from tree ${shortenId(targetCommit.treeId)}.`));
  }
  if (mode === 'hard') {
    logLines.push(stdout('Working directory reset — local changes discarded.'));
  }
  if (orphanWarning) {
    logLines.push(stdout(`Note: ${orphanWarning}`));
  }

  const narrative: string[] = [
    attachedBranchName
      ? `Branch ref refs/heads/${attachedBranchName} was rewound to ${shortenId(targetCommit.id)}; HEAD followed it.`
      : `Detached HEAD was rewound to ${shortenId(targetCommit.id)}.`,
    mode === 'soft'
      ? '--soft kept your index and working directory untouched — every change you had staged is still staged, just relative to the new HEAD.'
      : mode === 'mixed'
        ? '--mixed rewrote the index from the target commit. Your working directory is unchanged, so unstaged edits remain visible to "git status".'
        : '--hard rewrote both the index and the working directory to match the target. Any local changes that were not committed are gone.',
    ...(orphanWarning ? [orphanWarning] : []),
  ];

  return ok({
    repository: next,
    logLines,
    narrative,
    createdObjects: [],
    warnings: orphanWarning ? [orphanWarning] : [],
  });
}

function resolveResetTarget(repo: Repository, target: string): CommitObject | null {
  const trimmed = target.trim();
  if (trimmed.length === 0) return null;

  // HEAD ~ N relative refs
  if (trimmed === 'HEAD' || trimmed.startsWith('HEAD~') || trimmed.startsWith('HEAD^')) {
    return resolveRelative(repo, trimmed);
  }

  const branch = repo.branches.get(trimmed);
  if (branch) {
    return getCommit(repo, branch.commitId);
  }
  if (isValidObjectId(trimmed) && repo.objects.has(trimmed as ObjectId)) {
    return getCommit(repo, trimmed as ObjectId);
  }
  if (/^[0-9a-f]{4,}$/.test(trimmed)) {
    let match: ObjectId | null = null;
    for (const id of repo.objects.keys()) {
      if (!id.startsWith(trimmed)) continue;
      const obj = repo.objects.get(id);
      if (!obj || !isCommitObject(obj)) continue;
      if (match !== null) return null; // ambiguous prefix
      match = id;
    }
    if (match) return getCommit(repo, match);
  }
  return null;
}

function resolveRelative(repo: Repository, ref: string): CommitObject | null {
  const head = resolveHead(repo);
  if (!head) return null;
  if (ref === 'HEAD') return head;
  const match = /^HEAD([~^])(\d+)?$/.exec(ref);
  if (!match) return null;
  const stepCount = match[2] ? Number.parseInt(match[2], 10) : 1;
  if (!Number.isFinite(stepCount) || stepCount < 0) return null;
  let current: CommitObject | null = head;
  for (let i = 0; i < stepCount; i++) {
    if (!current) return null;
    const parentId = current.parentIds[0];
    if (!parentId) return null;
    current = getCommit(repo, parentId);
  }
  return current;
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

/**
 * Returns a human-readable warning when a previously-pointed-at commit is
 * no longer reachable from any branch or from HEAD — i.e., a reset has
 * just orphaned some commits.
 */
function orphanCheck(repo: Repository, previousTip: ObjectId): string | null {
  for (const branch of repo.branches.values()) {
    if (branch.commitId === previousTip) return null;
  }
  if (repo.head?.mode === 'detached' && repo.head.commitId === previousTip) return null;
  return `Commit ${shortenId(previousTip)} and any of its descendants are now unreachable from a branch — they linger in the object database but are eligible for garbage collection.`;
}
