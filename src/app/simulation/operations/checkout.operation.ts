import type { BranchReference, ObjectId, Repository } from '../../models';
import { shortenId } from '../../models/object-id';
import { getCommit } from '../../utils/graph-traversal';
import { isCommitObject, isTreeObject } from '../../utils/guards';
import { isValidObjectId } from '../../validators/object-id.validator';
import { createBranch } from '../factories';
import { type OperationResult, ok, stdout, note, error } from './shared';

interface ResolvedTarget {
  readonly kind: 'branch' | 'commit';
  readonly commitId: ObjectId;
  readonly branchName: string | null;
}

/**
 * Resolve a checkout target by trying it as a branch first, then as a
 * commit id (full 12-char hash or a prefix). Returns null if it matches
 * neither.
 */
function resolveTarget(repo: Repository, target: string): ResolvedTarget | null {
  const branch = repo.branches.get(target);
  if (branch) {
    return { kind: 'branch', commitId: branch.commitId, branchName: branch.name };
  }
  if (isValidObjectId(target) && repo.objects.has(target as ObjectId)) {
    const commit = getCommit(repo, target as ObjectId);
    if (commit) return { kind: 'commit', commitId: commit.id, branchName: null };
  }
  if (/^[0-9a-f]{4,}$/.test(target)) {
    const matches: ObjectId[] = [];
    for (const id of repo.objects.keys()) {
      if (id.startsWith(target)) {
        const obj = repo.objects.get(id);
        if (obj && isCommitObject(obj)) matches.push(id);
        if (matches.length > 1) return null;
      }
    }
    if (matches.length === 1) {
      return { kind: 'commit', commitId: matches[0] as ObjectId, branchName: null };
    }
  }
  return null;
}

function materializeWorkingDirectory(repo: Repository, treeId: ObjectId): Map<string, string> {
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

/**
 * Simulate `git checkout <ref>` / `git switch <ref>`. Updates HEAD to
 * either follow a branch (attached) or point directly at a commit
 * (detached), and rewrites the working directory and index to match the
 * target commit's tree.
 */
export function gitCheckout(repo: Repository, target: string): OperationResult {
  const resolved = resolveTarget(repo, target);
  if (!resolved) {
    return error(
      `pathspec "${target}" did not match any branch or commit`,
      'list branches with "git branch"; commit hashes are 12 hex chars (7+ unique prefix works too)',
    );
  }

  const commit = getCommit(repo, resolved.commitId);
  if (!commit) {
    return error(`commit ${shortenId(resolved.commitId)} not found in the object database`);
  }

  const files = materializeWorkingDirectory(repo, commit.treeId);
  const head =
    resolved.kind === 'branch' && resolved.branchName !== null
      ? ({ mode: 'attached', branchName: resolved.branchName } as const)
      : ({ mode: 'detached', commitId: commit.id } as const);

  const nextRepo: Repository = {
    ...repo,
    head,
    workingDirectory: { entries: files },
    stagingArea: { entries: new Map(files) },
  };

  if (resolved.kind === 'branch') {
    return ok({
      repository: nextRepo,
      logLines: [stdout(`Switched to branch "${resolved.branchName}" (at ${shortenId(commit.id)}).`)],
      narrative: [
        `HEAD now points at refs/heads/${resolved.branchName}; new commits will fast-forward this branch.`,
        'The working directory and index were rewritten from the commit\'s tree — no Git objects were created.',
      ],
      createdObjects: [],
      warnings: [],
    });
  }

  return ok({
    repository: nextRepo,
    logLines: [
      stdout(`Note: you are now in detached HEAD state at ${shortenId(commit.id)}.`),
      note(
        '# Any new commits will not be reachable from a branch. Create one with "git checkout -b <name>" before moving on.',
      ),
    ],
    narrative: [
      'HEAD points directly at a commit, not through a branch. This is a "detached HEAD" — useful for exploring history without disturbing branches.',
      'New commits made here will be unreachable once HEAD moves again, unless you create a branch first.',
    ],
    createdObjects: [],
    warnings: ['You are in detached HEAD state.'],
  });
}

/**
 * `git checkout -b <name>` / `git switch -c <name>` — create the branch
 * (at HEAD) then immediately check it out.
 */
export function gitCheckoutNewBranch(repo: Repository, name: string): OperationResult {
  const head = repo.head;
  if (!head) {
    return error('cannot create branch: HEAD has no commits yet');
  }
  if (repo.branches.has(name)) {
    return error(`a branch named "${name}" already exists`);
  }
  const sourceCommitId = head.mode === 'attached' ? repo.branches.get(head.branchName)?.commitId ?? null : head.commitId;
  if (!sourceCommitId) {
    return error('HEAD does not resolve to a commit');
  }
  let branch: BranchReference;
  try {
    branch = createBranch(name, sourceCommitId);
  } catch (e) {
    return error(e instanceof Error ? e.message : String(e));
  }
  const branches = new Map(repo.branches);
  branches.set(branch.name, branch);
  const next: Repository = {
    ...repo,
    branches,
    head: { mode: 'attached', branchName: name },
  };
  return ok({
    repository: next,
    logLines: [stdout(`Switched to a new branch "${name}" at ${shortenId(sourceCommitId)}.`)],
    narrative: [
      `Created ref refs/heads/${name} pointing at ${shortenId(sourceCommitId)}.`,
      `HEAD now follows "${name}". The working directory and index are unchanged.`,
    ],
    createdObjects: [],
    warnings: [],
  });
}
