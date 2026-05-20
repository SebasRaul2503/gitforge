/**
 * Authorship metadata attached to a commit.
 *
 * Git tracks "author" (who wrote the change) and "committer" (who applied it
 * to the repository) separately. A rebase preserves the author and rewrites
 * the committer.
 */
export interface Author {
  readonly name: string;
  readonly email: string;
  /** Unix epoch in milliseconds — used to produce stable display ordering. */
  readonly timestamp: number;
}
