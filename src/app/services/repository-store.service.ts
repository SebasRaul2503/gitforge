import { Injectable, computed, signal } from '@angular/core';
import type {
  CommitObject,
  ObjectId,
  Repository,
  RepositoryOperation,
} from '../models';
import { computeLaneLayout, type RepositoryLayout } from '../graph/layout';
import { resolveHead } from '../utils/graph-traversal';
import { createEmptyRepository } from '../simulation/factories';
import { buildDemoRepository } from '../simulation/demo-repository';

/**
 * Reactive holder for the simulated repository.
 *
 * Everything is exposed through signals — components subscribe by simply
 * reading the signal in a template. State transitions are plain immutable
 * replacements: setRepository(next), where `next` is a freshly-constructed
 * Repository produced by an operation in the simulation/operations layer.
 */
@Injectable({ providedIn: 'root' })
export class RepositoryStore {
  private readonly repositorySignal = signal<Repository>(buildDemoRepository());
  private readonly selectedCommitSignal = signal<ObjectId | null>(null);
  private readonly hoveredCommitSignal = signal<ObjectId | null>(null);
  private readonly recentlyCreatedSignal = signal<ReadonlySet<ObjectId>>(new Set());

  readonly repository = this.repositorySignal.asReadonly();
  readonly selectedCommitId = this.selectedCommitSignal.asReadonly();
  readonly hoveredCommitId = this.hoveredCommitSignal.asReadonly();
  readonly recentlyCreated = this.recentlyCreatedSignal.asReadonly();

  readonly layout = computed<RepositoryLayout>(() =>
    computeLaneLayout(this.repositorySignal()),
  );

  readonly headCommit = computed<CommitObject | null>(() =>
    resolveHead(this.repositorySignal()),
  );

  readonly headRef = computed(() => this.repositorySignal().head);

  readonly branchCount = computed(() => this.repositorySignal().branches.size);
  readonly commitCount = computed(() => {
    let count = 0;
    for (const object of this.repositorySignal().objects.values()) {
      if (object.type === 'commit') count++;
    }
    return count;
  });

  readonly selectedCommit = computed<CommitObject | null>(() => {
    const id = this.selectedCommitSignal();
    if (!id) return null;
    const obj = this.repositorySignal().objects.get(id);
    return obj?.type === 'commit' ? obj : null;
  });

  readonly operations = computed<readonly RepositoryOperation[]>(
    () => this.repositorySignal().operations,
  );

  setRepository(next: Repository, createdObjects: readonly ObjectId[] = []): void {
    this.repositorySignal.set(next);
    this.recentlyCreatedSignal.set(new Set(createdObjects));
    const selected = this.selectedCommitSignal();
    if (selected && !next.objects.has(selected)) {
      this.selectedCommitSignal.set(null);
    }
  }

  selectCommit(id: ObjectId | null): void {
    this.selectedCommitSignal.set(id);
  }

  hoverCommit(id: ObjectId | null): void {
    this.hoveredCommitSignal.set(id);
  }

  reset(): void {
    this.repositorySignal.set(createEmptyRepository());
    this.selectedCommitSignal.set(null);
    this.hoveredCommitSignal.set(null);
    this.recentlyCreatedSignal.set(new Set());
  }

  reseedDemo(): void {
    this.repositorySignal.set(buildDemoRepository());
    this.selectedCommitSignal.set(null);
    this.recentlyCreatedSignal.set(new Set());
  }
}
