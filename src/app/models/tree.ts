import type { ObjectId } from './object-id';

export type FileMode = '100644' | '100755' | '040000';

export interface TreeEntry {
  readonly mode: FileMode;
  readonly type: 'tree' | 'blob';
  readonly objectId: ObjectId;
  readonly name: string;
}

/**
 * A tree object — a directory listing. Each entry maps a filename to
 * another tree (subdirectory) or a blob (file). Entries are canonicalised
 * by name so the tree id is stable.
 */
export interface TreeObject {
  readonly type: 'tree';
  readonly id: ObjectId;
  readonly entries: readonly TreeEntry[];
}
