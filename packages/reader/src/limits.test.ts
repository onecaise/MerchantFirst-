import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { blockedUntil, decideRead, isReservationAbandoned, LIMIT_MESSAGES, READ_LIMITS, type ReadHistory } from './limits';

const NOW = new Date('2026-12-10T15:00:00Z');
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000);
const daysAgo = (d: number) => hoursAgo(d * 24);
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000);

function history(overrides: Partial<ReadHistory> = {}): ReadHistory {
  return { readTimes: [], rejectionTimes: [], hasMonitor: false, spentTodayCents: 0, ...overrides };
}

describe('decideRead', () => {
  it('allows a new user', () => {
    expect(decideRead(history(), NOW)).toEqual({ allowed: true, code: 'ok', message: null, retryAt: null });
  });

  it('allows 4 reads today and stops at the 5th', () => {
    const four = [1, 2, 3, 4].map(hoursAgo);
    expect(decideRead(history({ readTimes: four }), NOW).allowed).toBe(true);
    const five = [1, 2, 3, 4, 20].map(hoursAgo);
    const d = decideRead(history({ readTimes: five }), NOW);
    expect(d).toMatchObject({ allowed: false, code: 'daily_limit', message: LIMIT_MESSAGES.daily_limit });
    // A slot frees up when the oldest of the five is 24 hours old.
    expect(d.retryAt).toEqual(hoursAgo(20 - 24));
  });

  it('uses a rolling 24 hours, not the calendar day', () => {
    expect(decideRead(history({ readTimes: [1, 2, 3, 4, 25].map(hoursAgo) }), NOW).allowed).toBe(true);
  });

  it('stops free users at 10 reads in 30 days', () => {
    const ten = Array.from({ length: 10 }, (_, i) => daysAgo(2 + i * 2));
    const d = decideRead(history({ readTimes: ten }), NOW);
    expect(d).toMatchObject({ allowed: false, code: 'monthly_limit' });
    expect(decideRead(history({ readTimes: ten.slice(1) }), NOW).allowed).toBe(true);
    // Reads older than 30 days don't count.
    expect(decideRead(history({ readTimes: [...ten.slice(1), daysAgo(31)] }), NOW).allowed).toBe(true);
  });

  it('gives Monitor subscribers 15 a month, with the same daily limit', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => daysAgo(2 + i * 2));
    expect(decideRead(history({ readTimes: twelve, hasMonitor: true }), NOW).allowed).toBe(true);
    expect(decideRead(history({ readTimes: twelve, hasMonitor: false }), NOW).code).toBe('monthly_limit');
    const fifteen = Array.from({ length: 15 }, (_, i) => daysAgo(1.5 + i * 1.5));
    expect(decideRead(history({ readTimes: fifteen, hasMonitor: true }), NOW).code).toBe('monthly_limit');
    const fiveToday = [1, 2, 3, 4, 5].map(hoursAgo);
    expect(decideRead(history({ readTimes: fiveToday, hasMonitor: true }), NOW).code).toBe('daily_limit');
  });

  it('pauses everyone when the day\'s spend reaches the budget, until UTC midnight', () => {
    expect(decideRead(history({ spentTodayCents: READ_LIMITS.dailyReadBudgetCents - 1 }), NOW).allowed).toBe(true);
    const d = decideRead(history({ spentTodayCents: READ_LIMITS.dailyReadBudgetCents }), NOW);
    expect(d).toEqual({ allowed: false, code: 'busy', message: 'Reading is busy, try again later.', retryAt: new Date('2026-12-11T00:00:00Z') });
    expect(decideRead(history({ spentTodayCents: 2500, hasMonitor: true }), NOW).code).toBe('busy');
  });

  it('reports a user limit before the global budget', () => {
    expect(decideRead(history({ readTimes: [1, 2, 3, 4, 5].map(hoursAgo), spentTodayCents: 9999 }), NOW).code).toBe('daily_limit');
  });

  it('reports a block before anything else', () => {
    const d = decideRead(history({ rejectionTimes: [1, 2, 3, 4, 5].map(hoursAgo), readTimes: [1, 2, 3, 4, 5].map(hoursAgo) }), NOW);
    expect(d.code).toBe('blocked');
  });

  it('uses the limits it is given', () => {
    const tight = { ...READ_LIMITS, freeDailyReads: 1 };
    expect(decideRead(history({ readTimes: [hoursAgo(1)] }), NOW, tight).code).toBe('daily_limit');
  });
});

describe('reservations', () => {
  it('counts a reservation in progress as a read, so a parallel upload hits the limit', () => {
    const fourReads = [1, 2, 3, 4].map(hoursAgo);
    expect(decideRead(history({ readTimes: fourReads }), NOW).allowed).toBe(true);
    // The 5th upload reserved a minute ago and is still being read: a 6th at the same moment is refused.
    const d = decideRead(history({ readTimes: fourReads, reservedTimes: [minutesAgo(1)] }), NOW);
    expect(d.code).toBe('daily_limit');
  });

  it('counts reservations toward the monthly limit too', () => {
    const nine = Array.from({ length: 9 }, (_, i) => daysAgo(2 + i * 2));
    expect(decideRead(history({ readTimes: nine, reservedTimes: [minutesAgo(5)] }), NOW).code).toBe('monthly_limit');
  });

  it('releases a reservation older than 15 minutes', () => {
    const fourReads = [1, 2, 3, 4].map(hoursAgo);
    expect(isReservationAbandoned(minutesAgo(14), NOW)).toBe(false);
    expect(isReservationAbandoned(minutesAgo(15), NOW)).toBe(true);
    expect(decideRead(history({ readTimes: fourReads, reservedTimes: [minutesAgo(16)] }), NOW).allowed).toBe(true);
    expect(decideRead(history({ readTimes: fourReads, reservedTimes: [minutesAgo(14)] }), NOW).allowed).toBe(false);
  });

  it("still counts an abandoned reservation's cost toward the daily budget", () => {
    // spentTodayCents sums every row, abandoned reservations included; releasing it doesn't refund the budget.
    const d = decideRead(history({ reservedTimes: [minutesAgo(60)], spentTodayCents: READ_LIMITS.dailyReadBudgetCents }), NOW);
    expect(d.code).toBe('busy');
  });
});

describe('blockedUntil', () => {
  it('blocks for 24 hours from the 5th rejection inside 24 hours', () => {
    const times = [10, 8, 6, 4, 2].map(hoursAgo);
    expect(blockedUntil(times, NOW)).toEqual(hoursAgo(2 - 24));
  });

  it('does not block at 4 rejections', () => {
    expect(blockedUntil([8, 6, 4, 2].map(hoursAgo), NOW)).toBeNull();
  });

  it('does not block when the 5 rejections are spread over more than 24 hours', () => {
    expect(blockedUntil([30, 20, 15, 10, 5].map(hoursAgo), NOW)).toBeNull();
  });

  it('keeps the block a full 24 hours even as older rejections age out', () => {
    // The 5th came 23 hours ago; the first of the run is now 30 hours old. Still blocked for one more hour.
    const times = [30, 28, 26, 24.5, 23].map(hoursAgo);
    expect(blockedUntil(times, NOW)).toEqual(hoursAgo(-1));
  });

  it('lifts the block after 24 hours', () => {
    expect(blockedUntil([34, 32, 30, 28, 26].map(hoursAgo), NOW)).toBeNull();
  });
});

describe('migration defaults', () => {
  it('match READ_LIMITS', () => {
    const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'supabase', 'migrations');
    const file = readdirSync(dir).find((f) => f.endsWith('_read_limits.sql'));
    expect(file).toBeDefined();
    const sql = readFileSync(join(dir, file!), 'utf8');
    const dflt = (column: string) => Number(sql.match(new RegExp(`${column} integer not null default (\\d+)`))?.[1]);
    expect({
      freeDailyReads: dflt('free_daily_reads'),
      freeMonthlyReads: dflt('free_monthly_reads'),
      monitorDailyReads: dflt('monitor_daily_reads'),
      monitorMonthlyReads: dflt('monitor_monthly_reads'),
      rejectionsToBlock: dflt('rejections_to_block'),
      rejectionWindowHours: dflt('rejection_window_hours'),
      blockHours: dflt('block_hours'),
      dailyReadBudgetCents: dflt('daily_read_budget_cents'),
      reservationTimeoutMinutes: dflt('reservation_timeout_minutes'),
    }).toEqual(READ_LIMITS);
  });
});
