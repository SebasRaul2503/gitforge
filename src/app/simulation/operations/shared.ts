import type { ObjectId, Repository } from '../../models';

/**
 * Severity of a terminal output line. Drives the colour of the rendered
 * line and lets the terminal route warnings/errors to the toast system
 * later (Phase 11).
 */
export type TerminalLineKind = 'stdout' | 'stderr' | 'note' | 'command';

export interface TerminalLine {
  readonly kind: TerminalLineKind;
  readonly text: string;
}

/**
 * Everything an operation reports back about a successful run.
 *
 * `repository` is the next immutable state; `logLines` are what the
 * terminal prints; `narrative` are short bullet-style explanations the
 * inspector renders to teach what happened internally; `createdObjects`
 * marks new ids so the graph can briefly highlight them.
 */
export interface OperationOutcome {
  readonly repository: Repository;
  readonly logLines: readonly TerminalLine[];
  readonly narrative: readonly string[];
  readonly createdObjects: readonly ObjectId[];
  readonly warnings: readonly string[];
}

export type OperationResult =
  | { readonly kind: 'ok'; readonly outcome: OperationOutcome }
  | { readonly kind: 'error'; readonly message: string; readonly hint?: string };

export function ok(outcome: OperationOutcome): OperationResult {
  return { kind: 'ok', outcome };
}

export function error(message: string, hint?: string): OperationResult {
  return hint !== undefined ? { kind: 'error', message, hint } : { kind: 'error', message };
}

export function stdout(text: string): TerminalLine {
  return { kind: 'stdout', text };
}

export function stderr(text: string): TerminalLine {
  return { kind: 'stderr', text };
}

export function note(text: string): TerminalLine {
  return { kind: 'note', text };
}
