import type { Lesson } from './lesson.types';

/**
 * Hand-written, opinionated lesson plans. Each step is one screenful of
 * focused content — short enough to read in passing, structured enough
 * to teach the underlying idea.
 */
export const LESSONS: readonly Lesson[] = [
  {
    id: 'objects',
    title: 'Objects: blob, tree, commit',
    subtitle: 'The three things Git actually stores.',
    minutes: 4,
    steps: [
      {
        id: 'objects-blob',
        kind: 'concept',
        title: 'A blob is just bytes',
        body: [
          'When you stage a file, Git takes its content, hashes it, and stores the bytes under that hash. That stored chunk is a "blob".',
          'Two files with identical content share one blob — no matter where they live or how many times they appear in history.',
        ],
        takeaways: [
          'A blob has no name and no path.',
          'A blob has no idea what file it represents — that information lives in the tree.',
        ],
      },
      {
        id: 'objects-tree',
        kind: 'concept',
        title: 'A tree is a directory listing',
        body: [
          'A tree maps names to other objects. Each entry says "this name → this object id" plus a file mode and a type (blob for files, tree for subdirectories).',
          'Subdirectories are stored as separate trees, referenced by the parent tree. The whole filesystem becomes a tree-of-trees.',
        ],
      },
      {
        id: 'objects-commit',
        kind: 'concept',
        title: 'A commit binds it together',
        body: [
          'A commit object stores: a pointer to one tree (the snapshot), zero or more parent commit ids, an author + a committer + timestamps, and a message.',
          'No file content lives in a commit. The commit just names the tree that holds everything at that moment.',
        ],
        takeaways: [
          'Root commits have zero parents.',
          'Merge commits have two or more.',
        ],
      },
      {
        id: 'objects-action',
        kind: 'action',
        title: 'See it for yourself',
        body: ['Click any commit in the graph, then open the "raw" tab in the inspector to see how the engine renders the commit and its tree.'],
        tryCommand: 'git log',
      },
    ],
  },
  {
    id: 'refs',
    title: 'Refs: branches and HEAD',
    subtitle: 'Why moving a pointer is so cheap.',
    minutes: 3,
    steps: [
      {
        id: 'refs-branch',
        kind: 'concept',
        title: 'A branch is a name',
        body: [
          'Real git stores each branch as a tiny file under .git/refs/heads/<name> containing one commit id.',
          'Creating a branch is just minting a new pointer — it does not copy any data. That is why "branching is free" in Git.',
        ],
        tryCommand: 'git branch experiment',
      },
      {
        id: 'refs-head',
        kind: 'concept',
        title: 'HEAD is special',
        body: [
          'HEAD is the pointer that means "the current commit". It usually points at a branch (attached); the branch then points at the commit.',
          'When you check out a raw commit, HEAD points directly at the commit and is "detached".',
        ],
      },
      {
        id: 'refs-detached',
        kind: 'concept',
        title: 'Why detached HEAD is risky',
        body: [
          'Commits you make on a detached HEAD have no branch pointing at them.',
          'As soon as HEAD moves again, those commits are only reachable by remembering their hash — and Git will eventually garbage-collect them.',
          'Make a branch first ("git checkout -b name") if you want to keep working from a historical commit.',
        ],
      },
    ],
  },
  {
    id: 'snapshots',
    title: 'Recording history',
    subtitle: 'What "git commit" really creates.',
    minutes: 5,
    steps: [
      {
        id: 'snap-edit',
        kind: 'action',
        title: 'Edit a file',
        body: ['Use the simulator-only directive to drop content into the working directory.'],
        tryCommand: ':write notes.md hello',
      },
      {
        id: 'snap-stage',
        kind: 'action',
        title: 'Stage it',
        body: ['"git add" copies the current content from the working directory into the staging area (the "index"). No blob is created yet.'],
        tryCommand: 'git add notes.md',
      },
      {
        id: 'snap-commit',
        kind: 'action',
        title: 'Commit it',
        body: ['"git commit" hashes the index into a tree, mints a fresh commit object, and updates the branch ref + HEAD in one atomic move.'],
        tryCommand: 'git commit -m "add notes"',
      },
      {
        id: 'snap-recap',
        kind: 'concept',
        title: 'What just happened',
        body: [
          'Blobs were created for every staged file.',
          'A tree object listed those blobs by name.',
          'A commit object pointed at that tree, recorded your message, and stored your previous HEAD as its parent.',
          'The branch ref moved to the new commit; HEAD followed.',
        ],
      },
    ],
  },
  {
    id: 'merge-vs-rebase',
    title: 'Merge vs. rebase',
    subtitle: 'Two ways to integrate work.',
    minutes: 4,
    steps: [
      {
        id: 'mr-merge',
        kind: 'concept',
        title: 'Merge preserves history',
        body: [
          'A merge commit has two parents. It records the exact ancestry of both lines of work.',
          'Fast-forward merges are special: when HEAD is strictly behind the target, no merge commit is needed — Git just moves the branch pointer.',
        ],
      },
      {
        id: 'mr-rebase',
        kind: 'concept',
        title: 'Rebase rewrites history',
        body: [
          'Rebase replays your commits on top of another base. Each replay produces a brand-new commit id — same message, same author, different parent.',
          'The original commits remain in the object database for a while, but no branch points at them anymore.',
        ],
      },
      {
        id: 'mr-choice',
        kind: 'concept',
        title: 'When to use which',
        body: [
          'Merge: keeps the full graph; ideal when the branching is meaningful (release branches, long-lived features).',
          'Rebase: produces a tidy, linear history; ideal before merging into a shared branch you want to keep readable.',
        ],
      },
    ],
  },
  {
    id: 'reset',
    title: 'Reset & undoing',
    subtitle: '--soft, --mixed, --hard.',
    minutes: 3,
    steps: [
      {
        id: 'reset-soft',
        kind: 'concept',
        title: '--soft moves HEAD only',
        body: [
          'Everything you had staged stays staged. Useful when you want to "uncommit" but keep all your changes ready to redo with a different message.',
        ],
      },
      {
        id: 'reset-mixed',
        kind: 'concept',
        title: '--mixed (default) also rewrites the index',
        body: [
          'HEAD moves, the index is rewritten from the target commit, your working directory is left alone.',
          'You end up with "all changes since the target" as unstaged edits.',
        ],
      },
      {
        id: 'reset-hard',
        kind: 'concept',
        title: '--hard discards everything',
        body: [
          'HEAD, index, and working directory all match the target commit.',
          'This is the only destructive form. Uncommitted local changes are gone.',
        ],
        takeaways: ['Try this command:'],
        tryCommand: 'git reset --hard HEAD~1',
      },
    ],
  },
];
