import type { CheckinsRepo } from '../ports';
import { checkinAnswers, parseCheckin } from '../shared/checkin';
import { task, type MockContext } from './db';

/** Bilans de la semaine dans la base mock (champ `checkins`, absent des anciennes bases). */
export function createMockCheckinsRepo(ctx: MockContext): CheckinsRepo {
  return {
    list: () => task(() => (ctx.read().checkins ?? [])
      .map((r) => parseCheckin(r.week, r.submittedAt, r.answers))
      .filter((c) => c !== null)
      .sort((a, b) => (a.week < b.week ? 1 : -1))),
    save: (c) => task(() => {
      ctx.write((db) => {
        const rows = (db.checkins ?? []).filter((r) => r.week !== c.week);
        db.checkins = [...rows, { week: c.week, submittedAt: c.submittedAt, answers: checkinAnswers(c) }];
      });
    }),
  };
}
