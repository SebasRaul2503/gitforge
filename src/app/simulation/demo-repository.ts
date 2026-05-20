import type { Author, BranchReference, Repository } from '../models';
import {
  createBranch,
  createCommit,
  createEmptyRepository,
  createTreeFromFiles,
  withObjects,
} from './factories';

/**
 * Build a small, hand-crafted repository used to populate the graph on
 * first load so the user immediately sees something representative.
 *
 * Topology:
 *
 *   main:    A ── B ── C ─────────── M
 *                       \           /
 *   feature:             D ── E ───┘
 *
 * That gives us all the interesting shapes — a root commit, linear
 * history, a branch, and a real two-parent merge commit — without yet
 * requiring the operation engine that lands in Phases 4–7.
 */
export function buildDemoRepository(): Repository {
  const baseTime = Date.UTC(2026, 4, 1, 9, 0, 0);
  const author = (offset: number): Author => ({
    name: 'gitforge',
    email: 'demo@gitforge.local',
    timestamp: baseTime + offset * 60_000,
  });

  let repo: Repository = createEmptyRepository();

  const treeA = createTreeFromFiles(
    new Map([
      ['README.md', '# project\n'],
      ['src/index.ts', "export const greeting = 'hello';\n"],
    ]),
  );
  repo = withObjects(repo, treeA.root, ...treeA.trees.filter((t) => t.id !== treeA.root.id), ...treeA.blobs);
  const commitA = createCommit({
    treeId: treeA.root.id,
    parentIds: [],
    author: author(0),
    message: 'chore: initial commit',
  });
  repo = withObjects(repo, commitA);

  const treeB = createTreeFromFiles(
    new Map([
      ['README.md', '# project\n\nA tiny demo for the graph engine.\n'],
      ['src/index.ts', "export const greeting = 'hello';\n"],
    ]),
  );
  repo = withObjects(repo, treeB.root, ...treeB.trees.filter((t) => t.id !== treeB.root.id), ...treeB.blobs);
  const commitB = createCommit({
    treeId: treeB.root.id,
    parentIds: [commitA.id],
    author: author(15),
    message: 'docs: write a real readme',
  });
  repo = withObjects(repo, commitB);

  const treeC = createTreeFromFiles(
    new Map([
      ['README.md', '# project\n\nA tiny demo for the graph engine.\n'],
      ['src/index.ts', "export const greeting = 'hello, world';\n"],
      ['src/util.ts', 'export const noop = () => undefined;\n'],
    ]),
  );
  repo = withObjects(repo, treeC.root, ...treeC.trees.filter((t) => t.id !== treeC.root.id), ...treeC.blobs);
  const commitC = createCommit({
    treeId: treeC.root.id,
    parentIds: [commitB.id],
    author: author(45),
    message: 'feat: add util module',
  });
  repo = withObjects(repo, commitC);

  // feature branch forks off commitB
  const treeD = createTreeFromFiles(
    new Map([
      ['README.md', '# project\n\nA tiny demo for the graph engine.\n'],
      ['src/index.ts', "export const greeting = 'hello';\n"],
      ['src/feature.ts', 'export const feature = true;\n'],
    ]),
  );
  repo = withObjects(repo, treeD.root, ...treeD.trees.filter((t) => t.id !== treeD.root.id), ...treeD.blobs);
  const commitD = createCommit({
    treeId: treeD.root.id,
    parentIds: [commitB.id],
    author: author(30),
    message: 'feat(feature): scaffold feature flag module',
  });
  repo = withObjects(repo, commitD);

  const treeE = createTreeFromFiles(
    new Map([
      ['README.md', '# project\n\nA tiny demo for the graph engine.\n'],
      ['src/index.ts', "export const greeting = 'hello';\n"],
      ['src/feature.ts', "export const feature = true;\nexport const variant = 'b';\n"],
    ]),
  );
  repo = withObjects(repo, treeE.root, ...treeE.trees.filter((t) => t.id !== treeE.root.id), ...treeE.blobs);
  const commitE = createCommit({
    treeId: treeE.root.id,
    parentIds: [commitD.id],
    author: author(60),
    message: 'feat(feature): pick a default variant',
  });
  repo = withObjects(repo, commitE);

  // merge feature → main (two-parent commit M)
  const treeM = createTreeFromFiles(
    new Map([
      ['README.md', '# project\n\nA tiny demo for the graph engine.\n'],
      ['src/index.ts', "export const greeting = 'hello, world';\n"],
      ['src/util.ts', 'export const noop = () => undefined;\n'],
      ['src/feature.ts', "export const feature = true;\nexport const variant = 'b';\n"],
    ]),
  );
  repo = withObjects(repo, treeM.root, ...treeM.trees.filter((t) => t.id !== treeM.root.id), ...treeM.blobs);
  const commitM = createCommit({
    treeId: treeM.root.id,
    parentIds: [commitC.id, commitE.id],
    author: author(75),
    message: "merge: bring feature into main",
  });
  repo = withObjects(repo, commitM);

  const main: BranchReference = createBranch('main', commitM.id);
  const feature: BranchReference = createBranch('feature', commitE.id);
  const branches = new Map<string, BranchReference>([
    [main.name, main],
    [feature.name, feature],
  ]);

  const workingFiles = new Map<string, string>([
    ['README.md', '# project\n\nA tiny demo for the graph engine.\n'],
    ['src/index.ts', "export const greeting = 'hello, world';\n"],
    ['src/util.ts', 'export const noop = () => undefined;\n'],
    ['src/feature.ts', "export const feature = true;\nexport const variant = 'b';\n"],
  ]);

  return {
    ...repo,
    branches,
    head: { mode: 'attached', branchName: 'main' },
    workingDirectory: { entries: workingFiles },
    stagingArea: { entries: new Map(workingFiles) },
  };
}
