import { describe, expect, it } from 'vitest';
import { hashString, hashRecord } from './hash';
import { OBJECT_ID_LENGTH, OBJECT_ID_PATTERN } from '../models/object-id';

describe('hashString', () => {
  it('produces a 12-char lowercase hex string', () => {
    const id = hashString('hello');
    expect(id).toHaveLength(OBJECT_ID_LENGTH);
    expect(OBJECT_ID_PATTERN.test(id)).toBe(true);
  });

  it('is deterministic — identical input produces identical output', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('')).toBe(hashString(''));
  });

  it('differs between near-identical inputs (avalanche)', () => {
    expect(hashString('a')).not.toBe(hashString('b'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
    expect(hashString('foo')).not.toBe(hashString('foO'));
  });

  it('distributes 1000 random-ish inputs with no collisions', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      ids.add(hashString(`payload-${i}-${i * 31}`));
    }
    expect(ids.size).toBe(1000);
  });

  it('handles multi-byte and empty strings', () => {
    expect(() => hashString('')).not.toThrow();
    expect(() => hashString('☃')).not.toThrow();
    expect(hashString('☃')).not.toBe(hashString(''));
  });
});

describe('hashRecord', () => {
  it('is independent of field order', () => {
    const a = hashRecord([
      ['author', 'jane'],
      ['message', 'init'],
    ]);
    const b = hashRecord([
      ['message', 'init'],
      ['author', 'jane'],
    ]);
    expect(a).toBe(b);
  });

  it('changes when any value changes', () => {
    const base = hashRecord([
      ['k', 'v'],
      ['k2', 'v2'],
    ]);
    const changed = hashRecord([
      ['k', 'v-changed'],
      ['k2', 'v2'],
    ]);
    expect(base).not.toBe(changed);
  });
});
