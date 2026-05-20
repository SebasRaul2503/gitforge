import type { Repository } from '../models';
import { parseCommand, type ParsedCommand } from './command-parser';
import {
  type OperationResult,
  createBranchAtHead,
  deleteBranch,
  error,
  gitAdd,
  gitCheckout,
  gitCheckoutNewBranch,
  gitCommit,
  gitInit,
  gitLog,
  gitMerge,
  gitRebase,
  gitReset,
  gitStatus,
  type ResetMode,
  listBranches,
  writeFile,
} from './operations';

export interface DispatchOutcome {
  readonly result: OperationResult;
  readonly command: ParsedCommand;
}

/**
 * Take a raw command string and a current Repository, produce a result.
 *
 * The dispatcher is intentionally exhaustive: every recognised command
 * has a case. Unknown commands return an error result — they NEVER throw
 * and NEVER mutate the repository, matching the edge-case requirement
 * that the app must not crash on bad input.
 */
export function dispatchCommand(repo: Repository, input: string): DispatchOutcome {
  const command = parseCommand(input);
  switch (command.kind) {
    case 'empty':
      return { command, result: error('') };
    case 'error':
      return { command, result: error(command.message) };
    case 'directive':
      return { command, result: dispatchDirective(repo, command.name, command.args) };
    case 'git':
      return { command, result: dispatchGit(repo, command.subcommand, command.args) };
  }
}

function dispatchGit(repo: Repository, sub: string, args: readonly string[]): OperationResult {
  switch (sub) {
    case 'init':
      return gitInit(repo);
    case 'add': {
      const [target] = args;
      if (!target) return error('usage: git add <pathspec> | .', 'try "git add ."');
      return gitAdd(repo, target);
    }
    case 'commit': {
      const message = extractCommitMessage(args);
      if (message === null) {
        return error('usage: git commit -m "<message>"', 'pass a message via -m');
      }
      return gitCommit(repo, message);
    }
    case 'status':
      return gitStatus(repo);
    case 'log':
      return gitLog(repo);
    case 'branch':
      return dispatchBranch(repo, args);
    case 'checkout':
    case 'switch':
      return dispatchCheckout(repo, sub, args);
    case 'merge': {
      const [target] = args;
      if (!target) return error('usage: git merge <branch>');
      return gitMerge(repo, target);
    }
    case 'rebase': {
      const [target] = args;
      if (!target) return error('usage: git rebase <branch>');
      return gitRebase(repo, target);
    }
    case 'reset':
      return dispatchReset(repo, args);
    default:
      return error(
        `unknown subcommand "git ${sub}"`,
        'commands available in Phase 4: init, add, commit, status, log',
      );
  }
}

function dispatchReset(repo: Repository, args: readonly string[]): OperationResult {
  let mode: ResetMode = 'mixed';
  let target: string | null = null;
  for (const arg of args) {
    if (arg === '--soft') mode = 'soft';
    else if (arg === '--mixed') mode = 'mixed';
    else if (arg === '--hard') mode = 'hard';
    else if (!arg.startsWith('--')) target = arg;
  }
  if (!target) return error('usage: git reset [--soft|--mixed|--hard] <target>');
  return gitReset(repo, mode, target);
}

function dispatchBranch(repo: Repository, args: readonly string[]): OperationResult {
  if (args.length === 0) return listBranches(repo);
  if (args[0] === '-d' || args[0] === '--delete') {
    const name = args[1];
    if (!name) return error('usage: git branch -d <name>');
    return deleteBranch(repo, name);
  }
  const name = args[0];
  if (!name) return listBranches(repo);
  return createBranchAtHead(repo, name);
}

function dispatchCheckout(
  repo: Repository,
  command: string,
  args: readonly string[],
): OperationResult {
  if (args.length === 0) return error(`usage: git ${command} <target>`);
  if (args[0] === '-b' || args[0] === '-c') {
    const name = args[1];
    if (!name) return error(`usage: git ${command} ${args[0]} <name>`);
    return gitCheckoutNewBranch(repo, name);
  }
  return gitCheckout(repo, args[0] ?? '');
}

function dispatchDirective(
  repo: Repository,
  name: string,
  args: readonly string[],
): OperationResult {
  switch (name) {
    case 'write': {
      const [path, ...rest] = args;
      if (!path) {
        return error('usage: :write <path> <content>', 'example: :write notes.md "first line"');
      }
      const content = rest.join(' ');
      return writeFile(repo, path, content);
    }
    case 'help':
    case 'h':
      return {
        kind: 'ok',
        outcome: {
          repository: repo,
          logLines: helpLines(),
          narrative: [],
          createdObjects: [],
          warnings: [],
        },
      };
    default:
      return error(`unknown directive ":${name}"`, 'try ":help" for the command list');
  }
}

function extractCommitMessage(args: readonly string[]): string | null {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-m' || arg === '--message') {
      return args[i + 1] ?? null;
    }
    if (arg !== undefined && arg.startsWith('--message=')) {
      return arg.slice('--message='.length);
    }
    if (arg !== undefined && arg.startsWith('-m=')) {
      return arg.slice('-m='.length);
    }
  }
  return null;
}

function helpLines() {
  return [
    { kind: 'stdout' as const, text: 'GitForge commands:' },
    { kind: 'stdout' as const, text: '  git init                       reset the repository to an empty state' },
    { kind: 'stdout' as const, text: '  :write <path> <content>        write a file into the working directory' },
    { kind: 'stdout' as const, text: '  git add <path> | .             stage one path, or everything' },
    { kind: 'stdout' as const, text: '  git commit -m "<message>"      mint blobs/tree/commit + move HEAD' },
    { kind: 'stdout' as const, text: '  git status                     show working tree / index / HEAD diff' },
    { kind: 'stdout' as const, text: '  git log                        walk ancestors of HEAD' },
    { kind: 'stdout' as const, text: '  git branch [name]              list branches, or create one at HEAD' },
    { kind: 'stdout' as const, text: '  git branch -d <name>           delete a branch' },
    { kind: 'stdout' as const, text: '  git checkout <ref> | <commit>  move HEAD; detaches if a raw commit' },
    { kind: 'stdout' as const, text: '  git checkout -b <name>         create + switch to a new branch' },
    { kind: 'stdout' as const, text: '  git switch <ref>               alias for checkout (no detach by default)' },
    { kind: 'stdout' as const, text: '  git merge <branch>             fast-forward or three-way merge into HEAD' },
    { kind: 'stdout' as const, text: '  git rebase <branch>            replay current commits on top of another ref' },
    { kind: 'stdout' as const, text: '  git reset [--soft|--mixed|--hard] <target>' },
    { kind: 'stdout' as const, text: '                                 move HEAD (and branch), optionally rewrite index / working dir' },
    { kind: 'stdout' as const, text: '  :help                          show this help' },
  ];
}
