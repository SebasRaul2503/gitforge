import type { Repository } from '../models';
import { parseCommand, type ParsedCommand } from './command-parser';
import {
  type OperationResult,
  error,
  gitAdd,
  gitCommit,
  gitInit,
  gitLog,
  gitStatus,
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
    default:
      return error(
        `unknown subcommand "git ${sub}"`,
        'commands available in Phase 4: init, add, commit, status, log',
      );
  }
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
    { kind: 'stdout' as const, text: 'Phase 4 commands:' },
    { kind: 'stdout' as const, text: '  git init                       reset the repository to an empty state' },
    { kind: 'stdout' as const, text: '  :write <path> <content>        write a file into the working directory' },
    { kind: 'stdout' as const, text: '  git add <path> | .             stage one path, or everything' },
    { kind: 'stdout' as const, text: '  git commit -m "<message>"      mint blobs/tree/commit + move HEAD' },
    { kind: 'stdout' as const, text: '  git status                     show working tree / index / HEAD diff' },
    { kind: 'stdout' as const, text: '  git log                        walk ancestors of HEAD' },
    { kind: 'stdout' as const, text: '  :help                          show this help' },
  ];
}
