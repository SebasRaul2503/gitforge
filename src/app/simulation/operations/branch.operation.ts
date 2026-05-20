import type { BranchReference, ObjectId, Repository } from '../../models';
import { shortenId } from '../../models/object-id';
import { resolveHead } from '../../utils/graph-traversal';
import { createBranch } from '../factories';
import { isValidObjectId } from '../../validators/object-id.validator';
import { type OperationResult, ok, stdout, error } from './shared';

/**
 * `git branch` with no args — list every branch, marking the current one.
 */
export function listBranches(repo: Repository): OperationResult {
  if (repo.branches.size === 0) {
    return ok({
      repository: repo,
      logLines: [stdout('No branches yet — create the first commit to mint "main".')],
      narrative: [],
      createdObjects: [],
      warnings: [],
    });
  }
  const attached = repo.head?.mode === 'attached' ? repo.head.branchName : null;
  const lines = [...repo.branches.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((b) =>
      stdout(
        `${b.name === attached ? '* ' : '  '}${b.name.padEnd(24, ' ')}${shortenId(b.commitId)}`,
      ),
    );
  return ok({ repository: repo, logLines: lines, narrative: [], createdObjects: [], warnings: [] });
}

/**
 * `git branch <name>` — create a new branch pointing at HEAD's commit.
 * Does NOT move HEAD (use checkout / switch for that).
 */
export function createBranchAtHead(repo: Repository, name: string): OperationResult {
  const headCommit = resolveHead(repo);
  if (!headCommit) {
    return error('cannot create branch: HEAD does not point at any commit', 'commit something first');
  }
  if (repo.branches.has(name)) {
    return error(`a branch named "${name}" already exists`);
  }
  let branch: BranchReference;
  try {
    branch = createBranch(name, headCommit.id);
  } catch (e) {
    return error(e instanceof Error ? e.message : String(e));
  }
  const branches = new Map(repo.branches);
  branches.set(branch.name, branch);
  return ok({
    repository: { ...repo, branches },
    logLines: [stdout(`Created branch "${name}" at ${shortenId(headCommit.id)}.`)],
    narrative: [
      `Refs/heads/${name} is a new pointer at commit ${shortenId(headCommit.id)}.`,
      'No objects were created — branches are cheap because they\'re just file-backed names pointing at existing commits.',
      'HEAD has not moved. Use "git checkout '+name+'" or "git switch '+name+'" to start working on it.',
    ],
    createdObjects: [],
    warnings: [],
  });
}

/**
 * `git branch -d <name>` — delete a branch. Refuses if it is the
 * currently attached branch.
 */
export function deleteBranch(repo: Repository, name: string): OperationResult {
  const branch = repo.branches.get(name);
  if (!branch) {
    return error(`branch "${name}" not found`);
  }
  if (repo.head?.mode === 'attached' && repo.head.branchName === name) {
    return error(
      `cannot delete branch "${name}" checked out at HEAD`,
      'switch to another branch first',
    );
  }
  const branches = new Map(repo.branches);
  branches.delete(name);

  const orphanWarning = isCommitOrphanedByDeletion(repo, branch.commitId, name)
    ? `Commit ${shortenId(branch.commitId)} is no longer referenced by any branch — it remains in the object database but is unreachable until you garbage-collect or create a new ref pointing at it.`
    : null;

  return ok({
    repository: { ...repo, branches },
    logLines: [stdout(`Deleted branch "${name}" (was ${shortenId(branch.commitId)}).`)],
    narrative: [
      `The ref refs/heads/${name} is gone.`,
      ...(orphanWarning ? [orphanWarning] : []),
    ],
    createdObjects: [],
    warnings: orphanWarning ? [orphanWarning] : [],
  });
}

function isCommitOrphanedByDeletion(repo: Repository, commitId: ObjectId, deletedName: string): boolean {
  for (const [name, branch] of repo.branches) {
    if (name === deletedName) continue;
    if (branch.commitId === commitId) return false;
  }
  if (repo.head?.mode === 'detached' && repo.head.commitId === commitId) {
    return false;
  }
  return true;
}

export function isValidCommitTarget(repo: Repository, target: string): target is string {
  if (!isValidObjectId(target)) return false;
  return repo.objects.has(target as ObjectId);
}
