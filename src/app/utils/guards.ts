import type { BlobObject, CommitObject, GitObject, TreeObject } from '../models';

export function isCommitObject(object: GitObject): object is CommitObject {
  return object.type === 'commit';
}

export function isTreeObject(object: GitObject): object is TreeObject {
  return object.type === 'tree';
}

export function isBlobObject(object: GitObject): object is BlobObject {
  return object.type === 'blob';
}

export function isMergeCommit(commit: CommitObject): boolean {
  return commit.parentIds.length >= 2;
}

export function isRootCommit(commit: CommitObject): boolean {
  return commit.parentIds.length === 0;
}
