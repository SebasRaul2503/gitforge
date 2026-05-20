import type { Repository } from '../../models';
import { shortenId } from '../../models/object-id';
import { resolveHead, walkAncestors } from '../../utils/graph-traversal';
import { type OperationResult, ok, stdout, note } from './shared';

/**
 * Simulate `git status` — a textual diff of working directory ↔ index ↔
 * HEAD's tree. Strictly read-only.
 */
export function gitStatus(repo: Repository): OperationResult {
  const headCommit = resolveHead(repo);
  const headTree = headCommit ? collectHeadFiles(repo, headCommit.treeId) : new Map<string, string>();
  const staged = repo.stagingArea.entries;
  const wd = repo.workingDirectory.entries;

  const stagedChanges: string[] = [];
  const unstagedChanges: string[] = [];
  const untracked: string[] = [];

  const allPaths = new Set<string>([...headTree.keys(), ...staged.keys(), ...wd.keys()]);
  for (const path of [...allPaths].sort()) {
    const head = headTree.get(path);
    const idx = staged.get(path);
    const work = wd.get(path);

    if (head !== idx) {
      if (idx === undefined) stagedChanges.push(`  deleted:    ${path}`);
      else if (head === undefined) stagedChanges.push(`  new file:   ${path}`);
      else stagedChanges.push(`  modified:   ${path}`);
    }
    if (idx !== work) {
      if (work === undefined) unstagedChanges.push(`  deleted:    ${path}`);
      else if (idx === undefined && head === undefined) untracked.push(`  ${path}`);
      else unstagedChanges.push(`  modified:   ${path}`);
    }
  }

  const lines = [];
  const head = repo.head;
  if (head === null) {
    lines.push(stdout('On branch main (no commits yet)'));
  } else if (head.mode === 'attached') {
    lines.push(stdout(`On branch ${head.branchName}`));
  } else {
    lines.push(stdout(`HEAD detached at ${shortenId(head.commitId)}`));
  }

  if (stagedChanges.length > 0) {
    lines.push(stdout(''));
    lines.push(stdout('Changes to be committed:'));
    for (const l of stagedChanges) lines.push(stdout(l));
  }
  if (unstagedChanges.length > 0) {
    lines.push(stdout(''));
    lines.push(stdout('Changes not staged for commit:'));
    for (const l of unstagedChanges) lines.push(stdout(l));
  }
  if (untracked.length > 0) {
    lines.push(stdout(''));
    lines.push(stdout('Untracked files:'));
    for (const l of untracked) lines.push(stdout(l));
  }
  if (stagedChanges.length === 0 && unstagedChanges.length === 0 && untracked.length === 0) {
    lines.push(stdout(''));
    lines.push(stdout('nothing to commit, working tree clean'));
  }

  return ok({
    repository: repo,
    logLines: lines,
    narrative: [
      'Status compares three views: HEAD\'s tree, the index, and the working directory.',
      '"To be committed" = index differs from HEAD. "Not staged" = working dir differs from index.',
    ],
    createdObjects: [],
    warnings: [],
  });
}

/**
 * Simulate `git log` — walk first-parent ancestors of HEAD and print
 * commits as a compact list.
 */
export function gitLog(repo: Repository, limit = 20): OperationResult {
  const headCommit = resolveHead(repo);
  if (!headCommit) {
    return ok({
      repository: repo,
      logLines: [stdout('No commits yet.')],
      narrative: [],
      createdObjects: [],
      warnings: [],
    });
  }
  const lines = [];
  let n = 0;
  for (const commit of walkAncestors(repo, headCommit.id)) {
    if (n >= limit) break;
    const marker = commit.parentIds.length >= 2 ? '⌥' : '●';
    const refs = collectRefsAt(repo, commit.id);
    const refLabel = refs.length > 0 ? ` (${refs.join(', ')})` : '';
    lines.push(stdout(`${marker} ${shortenId(commit.id)}${refLabel}  ${firstLine(commit.message)}`));
    n++;
  }
  lines.push(note(`# walked ${n} commit(s) from HEAD`));
  return ok({
    repository: repo,
    logLines: lines,
    narrative: [`Walked back through ${n} commit(s) following parent pointers.`],
    createdObjects: [],
    warnings: [],
  });
}

function collectHeadFiles(repo: Repository, rootTreeId: string): Map<string, string> {
  const result = new Map<string, string>();
  const visit = (treeId: string, prefix: string): void => {
    const obj = repo.objects.get(treeId as never);
    if (!obj || obj.type !== 'tree') return;
    for (const entry of obj.entries) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.type === 'tree') {
        visit(entry.objectId, path);
      } else {
        const blob = repo.objects.get(entry.objectId);
        if (blob && blob.type === 'blob') result.set(path, blob.content);
      }
    }
  };
  visit(rootTreeId, '');
  return result;
}

function collectRefsAt(repo: Repository, id: string): string[] {
  const names: string[] = [];
  if (repo.head?.mode === 'attached') {
    const branch = repo.branches.get(repo.head.branchName);
    if (branch?.commitId === id) {
      names.push(`HEAD → ${repo.head.branchName}`);
    }
  } else if (repo.head?.mode === 'detached' && repo.head.commitId === id) {
    names.push('HEAD');
  }
  for (const branch of repo.branches.values()) {
    if (branch.commitId === id && !names.some((n) => n.endsWith(branch.name))) {
      names.push(branch.name);
    }
  }
  return names;
}

function firstLine(message: string): string {
  return message.split('\n')[0] ?? message;
}
