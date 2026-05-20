import type { Author } from './author';
import type { ObjectId } from './object-id';

/**
 * A commit object — a snapshot of the project at a moment in time. It
 * points at a single tree (the full project state), zero or more parent
 * commits (0 = root, 1 = normal, 2+ = merge), and carries author/committer
 * metadata plus a message.
 */
export interface CommitObject {
  readonly type: 'commit';
  readonly id: ObjectId;
  readonly treeId: ObjectId;
  readonly parentIds: readonly ObjectId[];
  readonly author: Author;
  readonly committer: Author;
  readonly message: string;
}
