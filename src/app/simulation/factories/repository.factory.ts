import type { BlobObject, CommitObject, GitObject, ObjectId, Repository, TreeObject } from '../../models';

/**
 * Construct an empty repository — the state immediately after `git init`.
 * HEAD is unborn (null); the working directory and staging area are empty.
 */
export function createEmptyRepository(): Repository {
  return {
    objects: new Map<ObjectId, GitObject>(),
    branches: new Map(),
    head: null,
    workingDirectory: { entries: new Map() },
    stagingArea: { entries: new Map() },
    operations: [],
  };
}

/**
 * Return a new objects map with the provided objects inserted. Existing
 * entries with the same id are left untouched — content-addressing
 * guarantees they encode the same data.
 */
export function withObjects(
  repo: Repository,
  ...objects: ReadonlyArray<CommitObject | TreeObject | BlobObject>
): Repository {
  const next = new Map(repo.objects);
  for (const object of objects) {
    if (!next.has(object.id)) {
      next.set(object.id, object);
    }
  }
  return { ...repo, objects: next };
}
