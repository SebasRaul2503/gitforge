/**
 * Branch / ref name validation. Modelled on git's `check-ref-format` rules,
 * trimmed to the subset that matters for an in-memory simulator:
 *
 *   - must be non-empty
 *   - no leading/trailing slash, no consecutive slashes
 *   - no ".." sequence, no leading "."
 *   - no whitespace, no control chars, no `:`, `?`, `*`, `[`, `\`, `~`, `^`
 *   - cannot end in `.lock`
 */
const FORBIDDEN_CHARS = /[\s:?*~^[\\]/;
const CONTROL_CHARS = /[\x00-\x1f\x7f]/;

export interface RefNameResult {
  readonly valid: boolean;
  readonly reason: string | null;
}

export function validateBranchName(name: string): RefNameResult {
  if (typeof name !== 'string' || name.length === 0) {
    return { valid: false, reason: 'branch name cannot be empty' };
  }
  if (name.length > 200) {
    return { valid: false, reason: 'branch name is too long (>200 chars)' };
  }
  if (name.startsWith('/') || name.endsWith('/')) {
    return { valid: false, reason: 'branch name cannot start or end with /' };
  }
  if (name.includes('//')) {
    return { valid: false, reason: 'branch name cannot contain consecutive slashes' };
  }
  if (name.startsWith('.')) {
    return { valid: false, reason: 'branch name cannot start with a dot' };
  }
  if (name.includes('..')) {
    return { valid: false, reason: 'branch name cannot contain ".."' };
  }
  if (name.endsWith('.lock')) {
    return { valid: false, reason: 'branch name cannot end with .lock' };
  }
  if (FORBIDDEN_CHARS.test(name) || CONTROL_CHARS.test(name)) {
    return { valid: false, reason: 'branch name contains a forbidden character' };
  }
  if (name === 'HEAD') {
    return { valid: false, reason: '"HEAD" is reserved' };
  }
  return { valid: true, reason: null };
}

export function isValidBranchName(name: string): boolean {
  return validateBranchName(name).valid;
}
