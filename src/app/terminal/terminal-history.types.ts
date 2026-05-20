import type { TerminalLine } from '../simulation/operations/shared';

export type TerminalEntryKind = 'prompt' | 'lines' | 'error' | 'narrative';

export interface PromptEntry {
  readonly kind: 'prompt';
  readonly id: string;
  readonly command: string;
}

export interface LinesEntry {
  readonly kind: 'lines';
  readonly id: string;
  readonly lines: readonly TerminalLine[];
}

export interface ErrorEntry {
  readonly kind: 'error';
  readonly id: string;
  readonly message: string;
  readonly hint?: string;
}

export interface NarrativeEntry {
  readonly kind: 'narrative';
  readonly id: string;
  readonly bullets: readonly string[];
}

export type TerminalEntry = PromptEntry | LinesEntry | ErrorEntry | NarrativeEntry;
