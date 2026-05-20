import { describe, expect, it } from 'vitest';
import {
  createBlob,
  createBranch,
  createCommit,
  createEmptyRepository,
  createTreeFromFiles,
  withObjects,
} from './';
import { OBJECT_ID_PATTERN } from '../../models/object-id';

describe('createBlob', () => {
  it('returns a content-addressed blob', () => {
    const a = createBlob('hello');
    const b = createBlob('hello');
    expect(a.id).toBe(b.id);
    expect(a.size).toBe('hello'.length);
    expect(OBJECT_ID_PATTERN.test(a.id)).toBe(true);
  });

  it('produces a different id for different content', () => {
    expect(createBlob('a').id).not.toBe(createBlob('b').id);
  });
});

describe('createTreeFromFiles', () => {
  it('builds a single root tree for flat files', () => {
    const result = createTreeFromFiles(
      new Map([
        ['a.txt', 'a'],
        ['b.txt', 'b'],
      ]),
    );
    expect(result.root.entries.length).toBe(2);
    expect(result.blobs.length).toBe(2);
    expect(result.root.entries.every((e) => e.type === 'blob')).toBe(true);
    expect(result.root.entries.map((e) => e.name)).toEqual(['a.txt', 'b.txt']);
  });

  it('expands nested paths into subtrees', () => {
    const result = createTreeFromFiles(
      new Map([
        ['src/index.ts', 'i'],
        ['src/util/lib.ts', 'l'],
        ['README.md', 'r'],
      ]),
    );
    const rootEntries = result.root.entries.map((e) => `${e.type}:${e.name}`).sort();
    expect(rootEntries).toEqual(['blob:README.md', 'tree:src']);
    expect(result.trees.length).toBeGreaterThanOrEqual(3); // root + src + src/util
  });

  it('is order-independent for the same files', () => {
    const a = createTreeFromFiles(
      new Map([
        ['x', '1'],
        ['y', '2'],
      ]),
    );
    const b = createTreeFromFiles(
      new Map([
        ['y', '2'],
        ['x', '1'],
      ]),
    );
    expect(a.root.id).toBe(b.root.id);
  });

  it('shares blobs across identical content', () => {
    const result = createTreeFromFiles(
      new Map([
        ['a.txt', 'same'],
        ['b.txt', 'same'],
      ]),
    );
    const ids = new Set(result.blobs.map((b) => b.id));
    expect(ids.size).toBe(1);
  });

  it('handles an empty file map without throwing', () => {
    const result = createTreeFromFiles(new Map());
    expect(result.root.entries.length).toBe(0);
  });
});

describe('createCommit', () => {
  it('produces deterministic ids for identical drafts', () => {
    const draft = {
      treeId: createBlob('x').id,
      parentIds: [],
      author: { name: 'a', email: 'a', timestamp: 1 },
      message: 'm',
    } as const;
    expect(createCommit(draft).id).toBe(createCommit(draft).id);
  });

  it('produces different ids when the nonce changes (rebase replay)', () => {
    const draft = {
      treeId: createBlob('x').id,
      parentIds: [],
      author: { name: 'a', email: 'a', timestamp: 1 },
      message: 'm',
    } as const;
    expect(createCommit({ ...draft, nonce: '1' }).id).not.toBe(
      createCommit({ ...draft, nonce: '2' }).id,
    );
  });
});

describe('createBranch', () => {
  it('rejects invalid names with a descriptive error', () => {
    expect(() => createBranch('', 'deadbeef0000' as never)).toThrow(/empty/);
    expect(() => createBranch('a..b', 'deadbeef0000' as never)).toThrow(/\.\./);
  });

  it('accepts valid names', () => {
    const b = createBranch('feature/x', 'deadbeef0000' as never);
    expect(b.name).toBe('feature/x');
    expect(b.type).toBe('branch');
  });
});

describe('createEmptyRepository / withObjects', () => {
  it('starts with empty maps and a null HEAD', () => {
    const repo = createEmptyRepository();
    expect(repo.objects.size).toBe(0);
    expect(repo.branches.size).toBe(0);
    expect(repo.head).toBeNull();
  });

  it('withObjects is idempotent on identical ids', () => {
    const repo = createEmptyRepository();
    const blob = createBlob('y');
    const r1 = withObjects(repo, blob);
    const r2 = withObjects(r1, blob);
    expect(r1.objects.size).toBe(1);
    expect(r2.objects.size).toBe(1);
  });
});
