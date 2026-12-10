/**
 * Read limits: how many statements a user may have read, and the global daily spend cap.
 *
 * The database enforces these in can_read_statement() (migration *_read_limits.sql), with the same defaults in
 * read_limit_settings. This file is the same rules in TypeScript so they can be unit-tested and their messages
 * shared; a test checks that the migration's defaults match READ_LIMITS.
 *
 * Windows: reads per day = last 24 hours; reads per month = last 30 days (both rolling). The spend cap is per
 * calendar day in UTC. Only full reads count (status read or needs_review, not reused), plus reservations still in
 * progress. Rejections are counted separately and can block a user.
 *
 * Reservations: can_read_statement() inserts a 'reserved' row when it allows a read (under a per-user lock, so two
 * uploads at once can't both slip under a limit). A reservation counts as a read for reservationTimeoutMinutes; after
 * that it is abandoned: released from the user's limits, and its recorded cost still counts toward the daily budget
 * (spentTodayCents includes every row).
 */

export const READ_LIMITS = {
  freeDailyReads: 5,
  freeMonthlyReads: 10,
  monitorDailyReads: 5,
  monitorMonthlyReads: 15,
  /** This many rejected uploads inside the window... */
  rejectionsToBlock: 5,
  rejectionWindowHours: 24,
  /** ...block reading for this long. */
  blockHours: 24,
  /** All users together. Reading pauses for everyone once the day's estimated spend reaches this. */
  dailyReadBudgetCents: 2500,
  /** An unfinished reservation older than this is abandoned. */
  reservationTimeoutMinutes: 15,
} as const;

export type ReadLimits = { [K in keyof typeof READ_LIMITS]: number };

export type LimitCode = 'ok' | 'blocked' | 'daily_limit' | 'monthly_limit' | 'busy';

export const LIMIT_MESSAGES: Record<Exclude<LimitCode, 'ok'>, string> = {
  blocked: "Several recent uploads weren't card processing statements, so uploads are paused for 24 hours.",
  daily_limit: "You've reached today's limit for statement reads. Try again tomorrow.",
  monthly_limit: "You've used this month's statement reads. You can read more next month.",
  busy: 'Reading is busy, try again later.',
};

export interface ReadHistory {
  /** created_at of this user's full reads (read / needs_review, not reused), any age. */
  readTimes: Date[];
  /** created_at of this user's rejected uploads (rejected_precheck / rejected_gatekeeper), any age. */
  rejectionTimes: Date[];
  /** created_at of this user's reservations that haven't finished yet (status reserved), any age. */
  reservedTimes?: Date[];
  hasMonitor: boolean;
  /** Estimated spend so far today (UTC), all users, in cents. */
  spentTodayCents: number;
}

export interface ReadDecision {
  allowed: boolean;
  code: LimitCode;
  /** Plain-language message for the app; null when allowed. */
  message: string | null;
  /** When the user can try again, if known. */
  retryAt: Date | null;
}

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

/** A reservation the Edge Function never finished: it no longer holds a place in the user's limits. */
export function isReservationAbandoned(reservedAt: Date, now: Date, limits: ReadLimits = READ_LIMITS): boolean {
  return reservedAt.getTime() <= now.getTime() - limits.reservationTimeoutMinutes * MINUTE;
}

/**
 * Until when this user is blocked, or null. A block starts at any rejection that is the Nth inside the rejection
 * window, and lasts blockHours from that rejection.
 */
export function blockedUntil(rejectionTimes: Date[], now: Date, limits: ReadLimits = READ_LIMITS): Date | null {
  const times = rejectionTimes.map((t) => t.getTime()).sort((a, b) => a - b);
  let until: number | null = null;
  for (const t of times) {
    if (t > now.getTime() || t <= now.getTime() - limits.blockHours * HOUR) continue;
    const inWindow = times.filter((u) => u > t - limits.rejectionWindowHours * HOUR && u <= t).length;
    if (inWindow >= limits.rejectionsToBlock) until = Math.max(until ?? 0, t + limits.blockHours * HOUR);
  }
  return until !== null && until > now.getTime() ? new Date(until) : null;
}

function nextUtcMidnight(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

/** Can this user have a statement read now? Checked in this order: blocked, daily, monthly, global budget. */
export function decideRead(history: ReadHistory, now: Date, limits: ReadLimits = READ_LIMITS): ReadDecision {
  const deny = (code: Exclude<LimitCode, 'ok'>, retryAt: Date | null): ReadDecision => ({
    allowed: false,
    code,
    message: LIMIT_MESSAGES[code],
    retryAt,
  });

  const blocked = blockedUntil(history.rejectionTimes, now, limits);
  if (blocked) return deny('blocked', blocked);

  // Reservations still in progress hold a place, like a finished read.
  const live = (history.reservedTimes ?? []).filter((t) => !isReservationAbandoned(t, now, limits));
  const since = (hours: number) =>
    [...history.readTimes, ...live]
      .map((t) => t.getTime())
      .filter((t) => t > now.getTime() - hours * HOUR && t <= now.getTime())
      .sort((a, b) => a - b);

  const daily = history.hasMonitor ? limits.monitorDailyReads : limits.freeDailyReads;
  const lastDay = since(24);
  if (lastDay.length >= daily) return deny('daily_limit', new Date(lastDay[0] + 24 * HOUR));

  const monthly = history.hasMonitor ? limits.monitorMonthlyReads : limits.freeMonthlyReads;
  const lastMonth = since(30 * 24);
  if (lastMonth.length >= monthly) return deny('monthly_limit', new Date(lastMonth[0] + 30 * 24 * HOUR));

  if (history.spentTodayCents >= limits.dailyReadBudgetCents) return deny('busy', nextUtcMidnight(now));

  return { allowed: true, code: 'ok', message: null, retryAt: null };
}
