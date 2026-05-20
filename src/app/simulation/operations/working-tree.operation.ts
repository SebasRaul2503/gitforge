import type { Repository } from '../../models';
import { type OperationResult, ok, stdout, note } from './shared';

/**
 * Simulator-only directive: `:write <path> <content>` writes a file into
 * the working directory without touching the staging area. Real git
 * delegates this to the editor; here it gives the user a way to make
 * something stageable without leaving the terminal.
 */
export function writeFile(repo: Repository, path: string, content: string): OperationResult {
  const nextEntries = new Map(repo.workingDirectory.entries);
  const wasPresent = nextEntries.has(path);
  nextEntries.set(path, content);

  return ok({
    repository: {
      ...repo,
      workingDirectory: { entries: nextEntries },
    },
    logLines: [
      stdout(wasPresent ? `Updated ${path} in the working directory.` : `Created ${path} in the working directory.`),
      note(`# Run "git add ${path}" to stage the change for the next commit.`),
    ],
    narrative: [
      'The working directory is just a key/value snapshot of paths to file content — no Git objects are minted yet.',
      'Until you stage and commit, this change exists only in the working directory.',
    ],
    createdObjects: [],
    warnings: [],
  });
}

/**
 * Simulate `git add` for a single path or for `.`/`--all` to stage every
 * tracked-or-untracked file in the working directory.
 */
export function gitAdd(repo: Repository, target: string): OperationResult {
  const wd = repo.workingDirectory.entries;
  const next = new Map(repo.stagingArea.entries);

  if (target === '.' || target === '--all' || target === '-A') {
    if (wd.size === 0) {
      return ok({
        repository: repo,
        logLines: [stdout('Nothing to add — the working directory is empty.')],
        narrative: [],
        createdObjects: [],
        warnings: [],
      });
    }
    for (const [path, content] of wd) {
      next.set(path, content);
    }
    return ok({
      repository: { ...repo, stagingArea: { entries: next } },
      logLines: [stdout(`Staged ${wd.size} path(s).`)],
      narrative: [
        'For each path in the working directory, the content is copied into the staging area (the "index").',
        'No blob objects are minted yet — blobs are created when you commit.',
      ],
      createdObjects: [],
      warnings: [],
    });
  }

  const content = wd.get(target);
  if (content === undefined) {
    return {
      kind: 'error',
      message: `pathspec '${target}' did not match any files`,
      hint: `Use ":write ${target} <content>" first, or pass "." to stage everything.`,
    };
  }

  next.set(target, content);
  return ok({
    repository: { ...repo, stagingArea: { entries: next } },
    logLines: [stdout(`Staged ${target}.`)],
    narrative: [
      `The current content of ${target} is copied from the working directory into the index.`,
      'Modifying the file in the working directory afterwards will not affect the staged version until you "add" again.',
    ],
    createdObjects: [],
    warnings: [],
  });
}
