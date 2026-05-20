import type { Author, BranchReference, Repository } from '../../models';
import { shortenId } from '../../models/object-id';
import { resolveHead } from '../../utils/graph-traversal';
import { createBranch, createCommit, createTreeFromFiles, withObjects } from '../factories';
import { type OperationResult, ok, stdout, note, error } from './shared';

const DEFAULT_BRANCH = 'main';

const SIMULATED_AUTHOR: Omit<Author, 'timestamp'> = {
  name: 'gitforge',
  email: 'you@gitforge.local',
};

/**
 * Simulate `git commit -m "<message>"`. The staging area is hashed into
 * a tree, a new commit object is minted pointing at that tree and (if
 * present) the current HEAD, the branch ref moves forward, and HEAD —
 * if attached — comes along for the ride.
 */
export function gitCommit(
  repo: Repository,
  message: string,
  now: () => number = Date.now,
): OperationResult {
  if (message.trim().length === 0) {
    return error('aborting commit due to empty commit message', 'pass a message via -m "<message>"');
  }

  if (repo.stagingArea.entries.size === 0) {
    return error(
      'nothing to commit, working tree clean',
      'use ":write <path> <content>" then "git add <path>"',
    );
  }

  const tree = createTreeFromFiles(repo.stagingArea.entries);
  let nextRepo = withObjects(
    repo,
    tree.root,
    ...tree.trees.filter((t) => t.id !== tree.root.id),
    ...tree.blobs,
  );

  const parent = resolveHead(repo);
  const author: Author = { ...SIMULATED_AUTHOR, timestamp: now() };
  const commit = createCommit({
    treeId: tree.root.id,
    parentIds: parent ? [parent.id] : [],
    author,
    message,
  });
  nextRepo = withObjects(nextRepo, commit);

  const head = repo.head;
  const branches = new Map(repo.branches);
  let attachedBranchName: string | null = null;

  if (head === null) {
    // unborn — create the default branch and attach HEAD to it
    const newBranch = createBranch(DEFAULT_BRANCH, commit.id);
    branches.set(newBranch.name, newBranch);
    attachedBranchName = newBranch.name;
  } else if (head.mode === 'attached') {
    const existing = branches.get(head.branchName);
    const moved: BranchReference =
      existing !== undefined
        ? { ...existing, commitId: commit.id }
        : createBranch(head.branchName, commit.id);
    branches.set(moved.name, moved);
    attachedBranchName = moved.name;
  }

  const nextHead =
    head === null
      ? { mode: 'attached' as const, branchName: DEFAULT_BRANCH }
      : head.mode === 'attached'
        ? head
        : { mode: 'detached' as const, commitId: commit.id };

  nextRepo = {
    ...nextRepo,
    branches,
    head: nextHead,
    // working directory mirrors the new HEAD's tree (we just committed it)
    workingDirectory: { entries: new Map(repo.stagingArea.entries) },
  };

  const createdObjects = [
    commit.id,
    tree.root.id,
    ...tree.trees.filter((t) => t.id !== tree.root.id).map((t) => t.id),
    ...tree.blobs.map((b) => b.id),
  ];

  const movement = attachedBranchName
    ? `${attachedBranchName} → ${shortenId(commit.id)}`
    : `(detached) HEAD → ${shortenId(commit.id)}`;

  const blobLines = tree.blobs
    .map((b) => `  ・ blob ${shortenId(b.id)} ← ${b.size} bytes`)
    .slice(0, 6);

  return ok({
    repository: nextRepo,
    logLines: [
      stdout(`[${attachedBranchName ?? 'detached'} ${shortenId(commit.id)}] ${firstLine(message)}`),
      stdout(`  ${tree.blobs.length} file(s) in tree, parent: ${parent ? shortenId(parent.id) : '(none — root commit)'}`),
      note(`# ${movement}`),
    ],
    narrative: [
      `Index → blobs: ${tree.blobs.length} blob object${tree.blobs.length === 1 ? '' : 's'} were minted from the staged content.`,
      `Blobs → tree: a single tree object (${shortenId(tree.root.id)}) was built referencing every staged path.`,
      `Tree → commit: commit ${shortenId(commit.id)} was created pointing at that tree, with parent ${parent ? shortenId(parent.id) : '(root)'}.`,
      attachedBranchName
        ? `Ref update: branch "${attachedBranchName}" now points at ${shortenId(commit.id)}; HEAD follows the branch.`
        : `Ref update: HEAD is detached and now points directly at ${shortenId(commit.id)}.`,
      ...blobLines,
    ],
    createdObjects,
    warnings: [],
  });
}

function firstLine(message: string): string {
  return message.split('\n')[0] ?? message;
}
