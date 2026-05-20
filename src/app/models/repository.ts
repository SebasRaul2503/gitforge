import type { GitObject } from './git-object';
import type { ObjectId } from './object-id';
import type { RepositoryOperation } from './operations';
import type { BranchReference, HeadReference } from './reference';
import type { StagingArea, WorkingDirectory } from './working-state';

/**
 * The complete state of a simulated repository.
 *
 * Everything is immutable: operations return a new `Repository` rather than
 * mutating the previous one. That makes time-travel, diffing two states,
 * and rendering transitions all trivial — and it matches Git's own object
 * model, which is append-only at the storage layer.
 *
 * `head` is `null` only in the brief window between `git init` and the
 * first commit (an "unborn" branch state).
 */
export interface Repository {
  readonly objects: ReadonlyMap<ObjectId, GitObject>;
  readonly branches: ReadonlyMap<string, BranchReference>;
  readonly head: HeadReference | null;
  readonly workingDirectory: WorkingDirectory;
  readonly stagingArea: StagingArea;
  readonly operations: readonly RepositoryOperation[];
}
