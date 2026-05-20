import { describe, expect, it } from 'vitest';
import { parseCommand } from './command-parser';

describe('parseCommand', () => {
  it('treats whitespace-only input as empty', () => {
    expect(parseCommand('   ').kind).toBe('empty');
  });

  it('parses git subcommands and args', () => {
    const result = parseCommand('git commit -m "hello world"');
    expect(result.kind).toBe('git');
    if (result.kind === 'git') {
      expect(result.subcommand).toBe('commit');
      expect(result.args).toEqual(['-m', 'hello world']);
    }
  });

  it('parses simulator directives starting with :', () => {
    const result = parseCommand(':write README.md "first line"');
    expect(result.kind).toBe('directive');
    if (result.kind === 'directive') {
      expect(result.name).toBe('write');
      expect(result.args).toEqual(['README.md', 'first line']);
    }
  });

  it('returns an error for unterminated quotes', () => {
    const result = parseCommand('git commit -m "oops');
    expect(result.kind).toBe('error');
  });

  it('returns an error for unrecognised heads', () => {
    expect(parseCommand('sudo rm -rf /').kind).toBe('error');
  });

  it('errors when git is given no subcommand', () => {
    expect(parseCommand('git').kind).toBe('error');
  });
});
