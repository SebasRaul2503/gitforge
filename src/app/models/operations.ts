import type { ObjectId } from './object-id';

/**
 * A high-level description of a completed merge — captured so the UI can
 * explain *what just happened* even after the resulting state has settled.
 *
 * `fastForward` is true when no merge commit was needed (the target ref
 * was strictly behind), in which case `mergeCommitId` is null.
 */
export interface MergeOperation {
  readonly type: 'merge';
  readonly id: string;
  readonly baseCommitId: ObjectId | null;
  readonly oursCommitId: ObjectId;
  readonly theirsCommitId: ObjectId;
  readonly mergeCommitId: ObjectId | null;
  readonly fastForward: boolean;
  readonly conflicts: readonly string[];
  readonly timestamp: number;
}

/**
 * A high-level description of a completed rebase. Each replayed commit
 * becomes a *new* commit object (different id, same tree + message + author)
 * — rebasing is the only routine git operation that rewrites history.
 */
export interface RebaseOperation {
  readonly type: 'rebase';
  readonly id: string;
  readonly ontoCommitId: ObjectId;
  readonly upstreamCommitId: ObjectId;
  readonly replayedCommitIds: readonly ObjectId[];
  readonly resultCommitIds: readonly ObjectId[];
  readonly timestamp: number;
}

export type RepositoryOperation = MergeOperation | RebaseOperation;
