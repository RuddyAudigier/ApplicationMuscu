import { SUPABASE_QUEUE_KEYS } from '@/data/queries';
import { claimLocalData, releaseLocalData } from '@/features/auth/userData';

const queue = SUPABASE_QUEUE_KEYS.queue;

beforeEach(() => {
  localStorage.clear();
  claimLocalData('me');
  localStorage.setItem(queue, '[1]');
});

describe('local data of the signed-in account', () => {
  it('survives an expired session when the same account signs in again', () => {
    claimLocalData('me');
    expect(localStorage.getItem(queue)).toBe('[1]');
  });

  it('is cleared before another account uses the device, and on sign-out', () => {
    claimLocalData('other');
    expect(localStorage.getItem(queue)).toBeNull();
    localStorage.setItem(queue, '[2]');
    releaseLocalData();
    expect(localStorage.getItem(queue)).toBeNull();
  });
});
