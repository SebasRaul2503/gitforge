import type { Repository } from '../../models';
import { createEmptyRepository } from '../factories';
import { type OperationResult, ok, stdout, note } from './shared';

/**
 * Simulate `git init` — replaces the current repository with a fresh,
 * unborn one. HEAD points symbolically at "main" but no commits exist
 * yet, so HEAD.mode === 'attached' with no resolvable commit.
 *
 * In real git this just creates the `.git/` directory; here it resets
 * the entire in-memory state.
 */
export function gitInit(_current: Repository): OperationResult {
  void _current;
  const next = createEmptyRepository();
  return ok({
    repository: next,
    logLines: [
      stdout('Initialized empty Git repository.'),
      note('# HEAD will attach to "main" once you record the first commit.'),
    ],
    narrative: [
      'A fresh object database is created — empty maps for objects, refs, working directory, and index.',
      'HEAD is unborn: it will attach to a branch on the first commit.',
    ],
    createdObjects: [],
    warnings: [],
  });
}
