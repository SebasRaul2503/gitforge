/**
 * A content-addressed identifier for a Git object.
 *
 * Real Git uses SHA-1 (40 hex chars) — GitForge uses a 12-char FNV-1a
 * derivative for compactness while preserving the same content-addressing
 * semantics: identical content produces the same id; different content
 * produces (effectively) different ids.
 *
 * The branded type prevents accidental confusion between hashes and other
 * strings (branch names, file paths, raw messages, etc.).
 */
declare const objectIdBrand: unique symbol;
export type ObjectId = string & { readonly [objectIdBrand]: true };

export const OBJECT_ID_LENGTH = 12;
export const OBJECT_ID_PATTERN = /^[0-9a-f]{12}$/;

export function asObjectId(value: string): ObjectId {
  if (!OBJECT_ID_PATTERN.test(value)) {
    throw new Error(`Invalid object id: "${value}" (expected ${OBJECT_ID_LENGTH} hex chars)`);
  }
  return value as ObjectId;
}

export function isObjectId(value: unknown): value is ObjectId {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value);
}

export function shortenId(id: ObjectId, length = 7): string {
  return id.slice(0, Math.max(1, Math.min(length, OBJECT_ID_LENGTH)));
}
