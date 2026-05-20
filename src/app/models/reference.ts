import type { ObjectId } from './object-id';

/**
 * A branch ref — a named, mutable pointer to a commit. Updating the
 * pointer (commit, reset, fast-forward merge) is how Git represents
 * forward progress along a line of work.
 */
export interface BranchReference {
  readonly type: 'branch';
  readonly name: string;
  readonly commitId: ObjectId;
}

/**
 * HEAD always points at "the current commit" — but it does so either
 * through a branch (the common case, an attached HEAD) or directly at a
 * commit (a detached HEAD, e.g. after checking out a tag or a raw sha).
 */
export type HeadReference =
  | { readonly mode: 'attached'; readonly branchName: string }
  | { readonly mode: 'detached'; readonly commitId: ObjectId };
