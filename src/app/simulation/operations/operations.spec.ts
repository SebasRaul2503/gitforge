import { beforeEach, describe, expect, it } from 'vitest';
import type { Repository } from '../../models';
import {
  createBranchAtHead,
  deleteBranch,
  gitAdd,
  gitCheckout,
  gitCheckoutNewBranch,
  gitCommit,
  gitInit,
  gitMerge,
  gitRebase,
  gitReset,
  gitStatus,
  listBranches,
  writeFile,
} from './';
import { createEmptyRepository } from '../factories';
import { resolveHead } from '../../utils/graph-traversal';
import { shortenId } from '../../models/object-id';

let clock = 0;
const now = (): number => ++clock;

function step(repo: Repository, mutate: (repo: Repository) => ReturnType<typeof gitCommit>): Repository {
  const result = mutate(repo);
  if (result.kind !== 'ok') {
    throw new Error(`expected ok, got error: ${result.message}`);
  }
  return result.outcome.repository;
}

function commit(repo: Repository, files: ReadonlyMap<string, string>, message: string): Repository {
  let next = repo;
  for (const [path, content] of files) {
    next = step(next, (r) => writeFile(r, path, content));
    next = step(next, (r) => gitAdd(r, path));
  }
  return step(next, (r) => gitCommit(r, message, now));
}

beforeEach(() => {
  clock = 1_700_000_000_000;
});

describe('gitInit / gitCommit', () => {
  it('produces an unborn HEAD that the first commit attaches', () => {
    const init = gitInit(createEmptyRepository());
    expect(init.kind).toBe('ok');
    if (init.kind !== 'ok') return;
    expect(init.outcome.repository.head).toBeNull();

    const repo = commit(
      init.outcome.repository,
      new Map([['a.txt', 'a']]),
      'first',
    );
    expect(repo.head?.mode).toBe('attached');
    if (repo.head?.mode !== 'attached') return;
    expect(repo.head.branchName).toBe('main');
    expect(repo.branches.has('main')).toBe(true);
    expect(resolveHead(repo)?.message).toBe('first');
    expect(resolveHead(repo)?.parentIds.length).toBe(0); // root commit
  });

  it('refuses a commit with an empty message', () => {
    let repo = commit(createEmptyRepository(), new Map([['x', 'x']]), 'init');
    repo = step(repo, (r) => writeFile(r, 'y', 'y'));
    repo = step(repo, (r) => gitAdd(r, 'y'));
    const result = gitCommit(repo, '   ');
    expect(result.kind).toBe('error');
  });

  it('refuses a commit when the index is empty', () => {
    const result = gitCommit(createEmptyRepository(), 'hi', now);
    expect(result.kind).toBe('error');
  });
});

describe('branch and checkout', () => {
  let repo: Repository;

  beforeEach(() => {
    repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'init');
  });

  it('createBranchAtHead refuses an unborn repository', () => {
    const result = createBranchAtHead(createEmptyRepository(), 'x');
    expect(result.kind).toBe('error');
  });

  it('createBranchAtHead refuses duplicates and invalid names', () => {
    expect(createBranchAtHead(repo, 'main').kind).toBe('error');
    expect(createBranchAtHead(repo, 'bad name').kind).toBe('error');
    expect(createBranchAtHead(repo, 'good').kind).toBe('ok');
  });

  it('listBranches reports the current branch with a leading *', () => {
    const result = listBranches(repo);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    const text = result.outcome.logLines.map((l) => l.text).join('\n');
    expect(text).toMatch(/\* main\s+/);
  });

  it('deleteBranch refuses the currently checked-out branch', () => {
    expect(deleteBranch(repo, 'main').kind).toBe('error');
  });

  it('deleteBranch warns when the removed ref orphans commits', () => {
    repo = step(repo, (r) => createBranchAtHead(r, 'extra'));
    repo = step(repo, (r) => gitCheckout(r, 'extra'));
    repo = commit(repo, new Map([['b', '2']]), 'on extra');
    repo = step(repo, (r) => gitCheckout(r, 'main'));
    const result = deleteBranch(repo, 'extra');
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.outcome.warnings.length).toBeGreaterThan(0);
    expect(result.outcome.warnings[0]).toMatch(/unreachable/i);
  });

  it('checkout of a branch attaches HEAD; checkout of a commit detaches', () => {
    repo = step(repo, (r) => createBranchAtHead(r, 'feature'));
    const switched = step(repo, (r) => gitCheckout(r, 'feature'));
    expect(switched.head?.mode).toBe('attached');

    const headCommit = resolveHead(switched);
    expect(headCommit).toBeTruthy();
    const detached = step(switched, (r) => gitCheckout(r, headCommit!.id));
    expect(detached.head?.mode).toBe('detached');
  });

  it('checkout -b creates and attaches in one step', () => {
    const result = gitCheckoutNewBranch(repo, 'feat');
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.outcome.repository.branches.has('feat')).toBe(true);
    expect(result.outcome.repository.head?.mode).toBe('attached');
  });

  it('checkout refuses unknown targets', () => {
    expect(gitCheckout(repo, 'no-such-branch-or-commit').kind).toBe('error');
  });
});

describe('git status', () => {
  it('reports unstaged and untracked files distinctly', () => {
    let repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'init');
    repo = step(repo, (r) => writeFile(r, 'a', '1-modified'));
    repo = step(repo, (r) => writeFile(r, 'b', 'new'));
    const result = gitStatus(repo);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    const text = result.outcome.logLines.map((l) => l.text).join('\n');
    expect(text).toMatch(/modified:\s+a/);
    expect(text).toMatch(/Untracked/);
  });
});

describe('git merge', () => {
  function setupForkedRepos(): { readonly repo: Repository; readonly ours: string; readonly theirs: string } {
    let repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'a');
    repo = step(repo, (r) => createBranchAtHead(r, 'feature'));
    repo = commit(repo, new Map([['a', '1'], ['b', '2']]), 'main: add b');
    repo = step(repo, (r) => gitCheckout(r, 'feature'));
    repo = commit(repo, new Map([['a', '1'], ['c', '3']]), 'feature: add c');
    repo = step(repo, (r) => gitCheckout(r, 'main'));
    return { repo, ours: 'main', theirs: 'feature' };
  }

  it('refuses a merge from a detached HEAD', () => {
    let repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'init');
    const headId = resolveHead(repo)!.id;
    repo = step(repo, (r) => gitCheckout(r, headId));
    expect(gitMerge(repo, 'main', now).kind).toBe('error');
  });

  it('fast-forwards when HEAD is strictly behind the target', () => {
    let repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'a');
    repo = step(repo, (r) => createBranchAtHead(r, 'feature'));
    repo = step(repo, (r) => gitCheckout(r, 'feature'));
    repo = commit(repo, new Map([['a', '2']]), 'b');
    repo = step(repo, (r) => gitCheckout(r, 'main'));

    const result = gitMerge(repo, 'feature', now);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    const op = result.outcome.repository.operations.at(-1);
    expect(op?.type).toBe('merge');
    expect(op && op.type === 'merge' ? op.fastForward : null).toBe(true);
  });

  it('creates a two-parent merge commit on divergent histories', () => {
    const { repo, theirs } = setupForkedRepos();
    const result = gitMerge(repo, theirs, now);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    const head = resolveHead(result.outcome.repository);
    expect(head?.parentIds.length).toBe(2);
  });

  it('marks files modified differently on both sides as conflicts and still produces a commit', () => {
    let repo = commit(createEmptyRepository(), new Map([['a', 'base']]), 'base');
    repo = step(repo, (r) => createBranchAtHead(r, 'feature'));
    repo = commit(repo, new Map([['a', 'ours']]), 'main: change a');
    repo = step(repo, (r) => gitCheckout(r, 'feature'));
    repo = commit(repo, new Map([['a', 'theirs']]), 'feature: change a');
    repo = step(repo, (r) => gitCheckout(r, 'main'));

    const result = gitMerge(repo, 'feature', now);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    const op = result.outcome.repository.operations.at(-1);
    expect(op?.type).toBe('merge');
    if (op?.type !== 'merge') return;
    expect(op.conflicts).toContain('a');
    expect(op.fastForward).toBe(false);
    expect(result.outcome.warnings.length).toBeGreaterThan(0);
  });

  it('handles "already up to date" cleanly', () => {
    let repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'a');
    repo = step(repo, (r) => createBranchAtHead(r, 'feature'));
    const result = gitMerge(repo, 'feature', now);
    expect(result.kind).toBe('ok');
  });
});

describe('git rebase', () => {
  function setup(): Repository {
    let repo = commit(createEmptyRepository(), new Map([['a', 'a0']]), 'a0');
    repo = step(repo, (r) => createBranchAtHead(r, 'feature'));
    repo = commit(repo, new Map([['a', 'a0'], ['m', 'main1']]), 'main: 1');
    repo = commit(repo, new Map([['a', 'a0'], ['m', 'main2']]), 'main: 2');
    repo = step(repo, (r) => gitCheckout(r, 'feature'));
    repo = commit(repo, new Map([['a', 'a0'], ['f', 'feat1']]), 'feat: 1');
    repo = commit(repo, new Map([['a', 'a0'], ['f', 'feat2']]), 'feat: 2');
    return repo;
  }

  it('rewrites feature commits onto main with new ids', () => {
    const repo = setup();
    const featureHeadBefore = resolveHead(repo)!.id;
    const result = gitRebase(repo, 'main', now);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    const newHead = resolveHead(result.outcome.repository);
    expect(newHead).toBeTruthy();
    expect(newHead!.id).not.toBe(featureHeadBefore);
    const op = result.outcome.repository.operations.at(-1);
    expect(op?.type).toBe('rebase');
    if (op?.type === 'rebase') {
      expect(op.resultCommitIds.length).toBe(2);
      expect(op.replayedCommitIds.length).toBe(2);
    }
  });

  it('handles root-commit-only branches by replaying every commit', () => {
    // feature shares only the root with main → rebase onto main replays the
    // non-root commits without touching the root itself
    let repo = commit(createEmptyRepository(), new Map([['a', 'a']]), 'root');
    repo = step(repo, (r) => createBranchAtHead(r, 'feature'));
    repo = commit(repo, new Map([['a', 'a'], ['m', 'main1']]), 'main: 1');
    repo = step(repo, (r) => gitCheckout(r, 'feature'));
    repo = commit(repo, new Map([['a', 'a'], ['f', 'feat1']]), 'feat: 1');
    const result = gitRebase(repo, 'main', now);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    const op = result.outcome.repository.operations.at(-1);
    if (op?.type === 'rebase') {
      expect(op.resultCommitIds.length).toBe(1);
    }
  });

  it('refuses rebase against an unknown target', () => {
    let repo = commit(createEmptyRepository(), new Map([['b', 'b']]), 'b');
    repo = step(repo, (r) => createBranchAtHead(r, 'unrelated'));
    expect(gitRebase(repo, 'no-such-target', now).kind).toBe('error');
  });
});

describe('git reset', () => {
  function setup(): Repository {
    let repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'a');
    repo = commit(repo, new Map([['a', '2']]), 'b');
    repo = commit(repo, new Map([['a', '3']]), 'c');
    return repo;
  }

  it('soft moves HEAD only', () => {
    const repo = setup();
    const head = resolveHead(repo)!;
    const result = gitReset(repo, 'soft', 'HEAD~1');
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(resolveHead(result.outcome.repository)!.id).not.toBe(head.id);
    // index untouched → still matches the latest tree we committed
    expect(result.outcome.repository.stagingArea.entries.get('a')).toBe('3');
  });

  it('mixed rewrites the index but keeps the working dir', () => {
    const repo = setup();
    const result = gitReset(repo, 'mixed', 'HEAD~1');
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.outcome.repository.stagingArea.entries.get('a')).toBe('2');
    expect(result.outcome.repository.workingDirectory.entries.get('a')).toBe('3');
  });

  it('hard rewrites both', () => {
    const repo = setup();
    const result = gitReset(repo, 'hard', 'HEAD~1');
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.outcome.repository.stagingArea.entries.get('a')).toBe('2');
    expect(result.outcome.repository.workingDirectory.entries.get('a')).toBe('2');
  });

  it('works on a detached HEAD', () => {
    let repo = setup();
    const id = resolveHead(repo)!.id;
    repo = step(repo, (r) => gitCheckout(r, id));
    const result = gitReset(repo, 'mixed', 'HEAD~1');
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.outcome.repository.head?.mode).toBe('detached');
  });

  it('warns when previous tip becomes unreachable', () => {
    const repo = setup();
    const result = gitReset(repo, 'hard', 'HEAD~2');
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.outcome.warnings.length).toBeGreaterThan(0);
  });

  it('refuses an unresolved target', () => {
    expect(gitReset(setup(), 'soft', 'no-such-ref').kind).toBe('error');
  });

  it('refuses HEAD~99 that walks past root', () => {
    expect(gitReset(setup(), 'soft', 'HEAD~99').kind).toBe('error');
  });
});

describe('detached HEAD commit flow', () => {
  it('allows a commit on detached HEAD without creating a branch', () => {
    let repo = commit(createEmptyRepository(), new Map([['a', '1']]), 'a');
    const headId = resolveHead(repo)!.id;
    repo = step(repo, (r) => gitCheckout(r, headId));
    expect(repo.head?.mode).toBe('detached');
    const result = gitCommit({
      ...repo,
      stagingArea: { entries: new Map([['b', '2']]) },
    }, 'detached-commit', now);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.outcome.repository.head?.mode).toBe('detached');
  });
});

describe('graceful error handling', () => {
  it('never throws for a fully empty repository', () => {
    const repo = createEmptyRepository();
    expect(() => gitStatus(repo)).not.toThrow();
    expect(() => listBranches(repo)).not.toThrow();
    expect(() => gitCommit(repo, 'x', now)).not.toThrow();
    expect(() => gitMerge(repo, 'foo', now)).not.toThrow();
    expect(() => gitRebase(repo, 'foo', now)).not.toThrow();
    expect(() => gitReset(repo, 'mixed', 'main')).not.toThrow();
  });

  it('expected error shapes carry a message', () => {
    const r1 = gitCheckout(createEmptyRepository(), 'main');
    expect(r1.kind).toBe('error');
    if (r1.kind === 'error') expect(r1.message.length).toBeGreaterThan(0);
  });

  // tag short-id helper so the suite touches every public helper at least once
  it('shortenId is used by terminal output without throwing for tiny ids', () => {
    expect(shortenId('aabbccddeeff' as never)).toMatch(/^[0-9a-f]{7}$/);
  });
});
