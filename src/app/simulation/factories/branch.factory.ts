import type { BranchReference, ObjectId } from '../../models';
import { validateBranchName } from '../../validators/reference.validator';

export function createBranch(name: string, commitId: ObjectId): BranchReference {
  const result = validateBranchName(name);
  if (!result.valid) {
    throw new Error(`Invalid branch name "${name}": ${result.reason}`);
  }
  return { type: 'branch', name, commitId };
}
