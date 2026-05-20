import { describe, expect, it } from 'vitest';
import { isValidBranchName, validateBranchName } from './reference.validator';

describe('validateBranchName', () => {
  it.each([
    ['main'],
    ['feature/foo'],
    ['fix-123'],
    ['v1.0'],
    ['a/b/c'],
  ])('accepts %p', (name) => {
    expect(isValidBranchName(name)).toBe(true);
  });

  it.each([
    [''],
    [' '],
    ['/leading'],
    ['trailing/'],
    ['double//slash'],
    ['.dotstart'],
    ['contains..dots'],
    ['ends.lock'],
    ['has space'],
    ['has:colon'],
    ['has*star'],
    ['HEAD'],
  ])('rejects %p', (name) => {
    expect(isValidBranchName(name)).toBe(false);
  });

  it('reports the reason for the rejection', () => {
    expect(validateBranchName('').reason).toMatch(/empty/);
    expect(validateBranchName('a..b').reason).toMatch(/\.\./);
    expect(validateBranchName('foo.lock').reason).toMatch(/\.lock/);
  });
});
