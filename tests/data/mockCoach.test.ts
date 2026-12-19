import { describe, expect, it } from 'vitest';
import { createMockBackend } from '../../src/data/mock';
import { DEMO_ACCOUNT, DEMO_CODE } from '../../src/data/mock/auth.repo';
import { CoachFailure, ValidationError, type DataBackend } from '../../src/data/ports';
import { MemoryStorage } from './helpers';

const ATHLETE = { name: 'Sam', email: 'sam@test.app', password: 'secret12' };

/** Valeur présente, sinon échec explicite du test. */
function must<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('valeur attendue');
  return v;
}

const code = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return e instanceof CoachFailure ? e.code : String(e);
  }
};

/** Démo connectée (coach) + un second compte confirmé (athlète). */
async function twoAccounts(): Promise<DataBackend> {
  const b = createMockBackend(new MemoryStorage());
  await b.auth.signUp(ATHLETE.name, ATHLETE.email, ATHLETE.password);
  return b; // l'inscription ne change pas le compte connecté (démo)
}
const asAthlete = async (b: DataBackend) => {
  await b.auth.confirmSignUp(ATHLETE.email, DEMO_CODE);
};
const asCoach = (b: DataBackend) => b.auth.signIn(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);

describe('coach (démo locale)', () => {
  it('rôle coach et règles d’invitation', async () => {
    const b = createMockBackend(new MemoryStorage());
    await b.coach.setCoach(true);
    expect(await b.coach.isCoach()).toBe(true);
    expect(await code(b.coach.invite(` ${DEMO_ACCOUNT.email.toUpperCase()} `))).toBe('self');
    for (let i = 0; i < 8; i++) await b.coach.invite(`a${String(i)}@test.app`);
    expect(await code(b.coach.invite('a9@test.app'))).toBe('too_many');
  });

  it('consentement obligatoire, acceptation, fin du lien', async () => {
    const b = await twoAccounts();
    await b.coach.invite(ATHLETE.email);
    await asAthlete(b);
    const invite = must((await b.coach.links()).asAthlete[0]);
    expect(invite.status).toBe('pending');
    expect(await code(b.coach.respond(invite.id, true, false))).toBe('consent');
    await b.coach.respond(invite.id, true, true);
    expect((await b.coach.links()).asAthlete[0]?.status).toBe('active');

    await asCoach(b);
    const link = must((await b.coach.links()).asCoach[0]);
    expect(link.status).toBe('active');
    const athleteId = must(link.athleteId);
    await b.coach.saveNotes(athleteId, 'genou fragile');
    await b.coach.end(link.id);
    expect((await b.coach.links()).asCoach).toEqual([]);
    expect(await b.coach.notes(athleteId)).toBe('');
  });

  it('équipe démo : lisible par le coach, journal en lecture seule, données séparées', async () => {
    const b = createMockBackend(new MemoryStorage());
    await must(b.coach.demo).addAthletes();
    const links = (await b.coach.links()).asCoach;
    expect(links.filter((l) => l.status === 'active')).toHaveLength(10);
    expect(links.filter((l) => l.status === 'pending')).toHaveLength(2);
    expect((await b.coach.seen('demo-athlete')).length).toBeGreaterThan(0);

    const lea = b.coach.athlete('demo-athlete');
    const perfs = await lea.performances.list();
    expect(perfs.length).toBeGreaterThan(0);
    const journal = must(await lea.journal.get());
    await expect(lea.journal.save(journal)).rejects.toBeInstanceOf(ValidationError);

    const mine = new Set((await b.performances.list()).map((p) => p.id));
    expect(perfs.some((p) => mine.has(p.id))).toBe(false);
  });
});
