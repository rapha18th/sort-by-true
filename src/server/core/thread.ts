import { context, redis, reddit } from '@devvit/web/server';
import { BANK } from '../../shared/bank';
import type { BankPuzzle } from '../../shared/bankTypes';
import {
  WEEKDAYS,
  WEEKDAY_NAMES,
  threadNumber,
  weekdayOf,
} from '../../shared/daily';
import type { MyResult, Stats, Streak } from '../../shared/api';

export const today = () => threadNumber(Date.now());

export function puzzleFor(n: number): BankPuzzle {
  const day = WEEKDAYS[weekdayOf(n)] ?? 'Mon';
  const list = BANK[day] ?? [];
  const week = Math.floor((n - 1) / 7);
  const p = list[((week % list.length) + list.length) % list.length];
  if (!p) throw new Error(`no puzzle for thread ${n}`);
  return p;
}

export const parOf = (p: BankPuzzle) =>
  p.solution.filter((x) => x !== 0).length;

// Which thread a post plays. Posts carry { n } in postData; anything else plays today.
export function threadOfPost(): number {
  const raw = context.postData?.n;
  return typeof raw === 'number' && raw >= 1 ? raw : today();
}

const K = {
  solve: (n: number) => `solve:${n}`,
  board: (n: number) => `board:${n}`,
  hist: (n: number) => `hist:${n}`,
  count: (n: number) => `count:${n}`,
  streak: (u: string) => `streak:${u}`,
  posted: (n: number) => `posted:${n}`,
};

export async function getStats(n: number): Promise<Stats> {
  const [count, hist] = await Promise.all([
    redis.get(K.count(n)),
    redis.hGetAll(K.hist(n)),
  ]);
  const h: Record<string, number> = {};
  for (const [k, v] of Object.entries(hist)) h[k] = Number(v);
  return { solvers: Number(count ?? 0), hist: h };
}

export async function getResult(
  n: number,
  user: string
): Promise<MyResult | null> {
  const raw = await redis.hGet(K.solve(n), user);
  if (!raw) return null;
  try {
    const r: unknown = JSON.parse(raw);
    if (
      r &&
      typeof r === 'object' &&
      'taps' in r &&
      'votes' in r &&
      'order' in r
    ) {
      const { taps, votes, order } = r;
      if (
        typeof taps === 'number' &&
        Array.isArray(votes) &&
        typeof order === 'number'
      )
        return { taps, votes: votes.map(Number), order };
    }
  } catch {
    // fall through
  }
  return null;
}

export async function getStreak(user: string): Promise<Streak> {
  const s = await redis.hGetAll(K.streak(user));
  return {
    current: Number(s.current ?? 0),
    best: Number(s.best ?? 0),
    last: Number(s.last ?? 0),
  };
}

// Solving the current thread on its own day extends the streak. Archive threads never touch it.
async function bumpStreak(user: string, n: number): Promise<Streak> {
  const s = await getStreak(user);
  if (n !== today() || s.last === n) return s;
  const current = s.last === n - 1 ? s.current + 1 : 1;
  const next = { current, best: Math.max(s.best, current), last: n };
  await redis.hSet(K.streak(user), {
    current: String(next.current),
    best: String(next.best),
    last: String(next.last),
  });
  return next;
}

export async function recordSolve(
  n: number,
  user: string,
  votes: number[],
  taps: number
) {
  const existing = await getResult(n, user);
  if (existing) return { me: existing, streak: await getStreak(user) };
  const order = await redis.incrBy(K.count(n), 1);
  const me: MyResult = { taps, votes, order };
  await redis.hSet(K.solve(n), { [user]: JSON.stringify(me) });
  await redis.hIncrBy(K.hist(n), String(Math.min(taps, 30)), 1);
  // Fewest votes wins; ties go to whoever verified first.
  await redis.zAdd(K.board(n), {
    member: user,
    score: taps * 1_000_000 + order,
  });
  const streak = await bumpStreak(user, n);
  return { me, streak };
}

export async function leaders(n: number) {
  const rows = await redis.zRange(K.board(n), 0, 9, { by: 'rank' });
  return rows.map((r) => ({
    user: r.member,
    taps: Math.floor(r.score / 1_000_000),
  }));
}

export function postTitle(n: number) {
  const p = puzzleFor(n);
  const wd = WEEKDAY_NAMES[weekdayOf(n)] ?? '';
  return `Sort by True #${n} · ${wd} · ${p.comments.length} comments, one honest order`;
}

// One post per thread number, even if the cron and a mod both ask.
export async function createThreadPost(n: number, force = false) {
  if (!force) {
    const claimed = await redis.hSetNX(
      K.posted(0),
      String(n),
      String(Date.now())
    );
    if (!claimed) return null;
  }
  return reddit.submitCustomPost({
    title: postTitle(n),
    postData: { n },
  });
}
