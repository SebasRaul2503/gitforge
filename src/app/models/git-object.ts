import type { BlobObject } from './blob';
import type { CommitObject } from './commit';
import type { TreeObject } from './tree';

export type GitObject = CommitObject | TreeObject | BlobObject;
export type GitObjectType = GitObject['type'];
