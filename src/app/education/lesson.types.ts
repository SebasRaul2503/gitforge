export type LessonStepKind = 'concept' | 'action';

export interface LessonStep {
  readonly id: string;
  readonly kind: LessonStepKind;
  readonly title: string;
  readonly body: readonly string[];
  readonly tryCommand?: string;
  readonly takeaways?: readonly string[];
}

export interface Lesson {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly minutes: number;
  readonly steps: readonly LessonStep[];
}
