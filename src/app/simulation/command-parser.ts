/**
 * Parse the very limited shell-ish syntax the in-app terminal accepts.
 *
 * Supported forms:
 *   git <subcommand> [args...]
 *   :<directive> [args...]      — simulator-only convenience commands
 *
 * Quoting: double quotes wrap whitespace-bearing arguments and survive
 * intact through the parse step ("hello world" → one arg). Backslash
 * escapes are not supported; the goal is teaching, not posixly-correct
 * shell emulation.
 */
export type ParsedCommand =
  | { readonly kind: 'git'; readonly subcommand: string; readonly args: readonly string[]; readonly raw: string }
  | { readonly kind: 'directive'; readonly name: string; readonly args: readonly string[]; readonly raw: string }
  | { readonly kind: 'empty'; readonly raw: string }
  | { readonly kind: 'error'; readonly message: string; readonly raw: string };

export function parseCommand(input: string): ParsedCommand {
  const raw = input;
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { kind: 'empty', raw };
  }

  const tokens = tokenize(trimmed);
  if (tokens.kind === 'error') {
    return { kind: 'error', message: tokens.message, raw };
  }
  const [head, ...rest] = tokens.tokens;
  if (head === undefined) {
    return { kind: 'empty', raw };
  }

  if (head.startsWith(':')) {
    return { kind: 'directive', name: head.slice(1), args: rest, raw };
  }
  if (head === 'git') {
    const [sub, ...args] = rest;
    if (sub === undefined) {
      return { kind: 'error', message: 'usage: git <command> [...args]', raw };
    }
    return { kind: 'git', subcommand: sub, args, raw };
  }

  return { kind: 'error', message: `unknown command "${head}" — try "git ..." or ":help"`, raw };
}

type TokenizeResult =
  | { kind: 'ok'; tokens: readonly string[] }
  | { kind: 'error'; message: string };

function tokenize(input: string): TokenizeResult {
  const tokens: string[] = [];
  let buffer = '';
  let inQuote = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charAt(i);
    if (ch === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (!inQuote && /\s/.test(ch)) {
      if (buffer.length > 0) {
        tokens.push(buffer);
        buffer = '';
      }
      continue;
    }
    buffer += ch;
  }
  if (inQuote) {
    return { kind: 'error', message: 'unterminated double-quoted string' };
  }
  if (buffer.length > 0) tokens.push(buffer);
  return { kind: 'ok', tokens };
}
