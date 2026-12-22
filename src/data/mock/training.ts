import type { TrainingData } from '../ports';
import type { MockContext } from './db';
import { createMockAdviceRepo } from './advice.repo';
import { createMockCoachNotesRepo } from './coachNotes.repo';
import { createMockCyclesRepo } from './cycles.repo';
import { createMockExercisesRepo } from './exercises.repo';
import { createMockPerformancesRepo } from './performances.repo';
import { createMockSessionsRepo } from './sessions.repo';
import { createMockWeekPlanRepo } from './weekPlan.repo';
import { createMockJournalRepo } from './journal.repo';
import { createMockCheckinsRepo } from './checkins.repo';
import { createMockNutritionRepo } from './nutrition.repo';

/** Dépôts d'entraînement sur une base mock. */
export function createMockTraining(ctx: MockContext): TrainingData {
  return {
    exercises: createMockExercisesRepo(ctx),
    sessions: createMockSessionsRepo(ctx),
    performances: createMockPerformancesRepo(ctx),
    coachNotes: createMockCoachNotesRepo(ctx),
    advice: createMockAdviceRepo(ctx),
    cycles: createMockCyclesRepo(ctx),
    weekPlan: createMockWeekPlanRepo(ctx),
    journal: createMockJournalRepo(ctx),
    checkins: createMockCheckinsRepo(ctx),
    nutrition: createMockNutritionRepo(ctx),
  };
}

