import { Injectable, computed, signal } from '@angular/core';
import { LESSONS } from './lessons.catalog';
import type { Lesson, LessonStep } from './lesson.types';

@Injectable({ providedIn: 'root' })
export class LearnService {
  readonly lessons: readonly Lesson[] = LESSONS;

  private readonly activeLessonIdSignal = signal<string | null>(null);
  private readonly stepIndexSignal = signal<number>(0);
  private readonly learnModeSignal = signal<boolean>(false);

  readonly activeLessonId = this.activeLessonIdSignal.asReadonly();
  readonly learnMode = this.learnModeSignal.asReadonly();
  readonly stepIndex = this.stepIndexSignal.asReadonly();

  readonly activeLesson = computed<Lesson | null>(() => {
    const id = this.activeLessonIdSignal();
    if (!id) return null;
    return this.lessons.find((l) => l.id === id) ?? null;
  });

  readonly activeStep = computed<LessonStep | null>(() => {
    const lesson = this.activeLesson();
    if (!lesson) return null;
    return lesson.steps[this.stepIndexSignal()] ?? null;
  });

  toggleLearnMode(): void {
    this.learnModeSignal.update((v) => !v);
  }

  setLearnMode(value: boolean): void {
    this.learnModeSignal.set(value);
  }

  openLesson(id: string): void {
    if (this.lessons.some((l) => l.id === id)) {
      this.activeLessonIdSignal.set(id);
      this.stepIndexSignal.set(0);
      this.learnModeSignal.set(true);
    }
  }

  closeLesson(): void {
    this.activeLessonIdSignal.set(null);
    this.stepIndexSignal.set(0);
  }

  nextStep(): void {
    const lesson = this.activeLesson();
    if (!lesson) return;
    const next = this.stepIndexSignal() + 1;
    if (next < lesson.steps.length) {
      this.stepIndexSignal.set(next);
    }
  }

  previousStep(): void {
    const prev = this.stepIndexSignal() - 1;
    if (prev >= 0) this.stepIndexSignal.set(prev);
  }
}
