/**
 * The working directory — what the user "sees" on disk.
 * Paths are POSIX-style; content is plain UTF-8 strings in this simulator.
 */
export interface WorkingDirectory {
  readonly entries: ReadonlyMap<string, string>;
}

/**
 * The staging area (also called the index). Git materialises this as a
 * binary file in `.git/index` — here we model it as an immutable map so
 * each simulated operation produces a fresh, comparable snapshot.
 */
export interface StagingArea {
  readonly entries: ReadonlyMap<string, string>;
}
