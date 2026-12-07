import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import { isSolved } from '../../shared/engine';
import { DAY_MS, startOf } from '../../shared/daily';
import type {
  CommentResponse,
  ErrorResponse,
  InitResponse,
  LeaderboardResponse,
  SolveResponse,
} from '../../shared/api';
import {
  getResult,
  getStats,
  getStreak,
  leaders,
  parOf,
  puzzleFor,
  recordSolve,
  threadOfPost,
  today,
} from '../core/thread';
import { WEEKDAYS, weekdayOf } from '../../shared/daily';

export const api = new Hono();

const fail = (message: string): ErrorResponse => ({ status: 'error', message });

api.get('/init', async (c) => {
  try {
    const n = threadOfPost();
    const p = puzzleFor(n);
    const username = (await reddit.getCurrentUsername()) ?? null;
    const [me, streak, stats] = await Promise.all([
      username ? getResult(n, username) : Promise.resolve(null),
      username
        ? getStreak(username)
        : Promise.resolve({ current: 0, best: 0, last: 0 }),
      getStats(n),
    ]);
    const t = today();
    return c.json<InitResponse>({
      type: 'init',
      n,
      today: t,
      weekday: weekdayOf(n),
      title: p.title,
      sub: p.sub,
      // The solution never leaves the server.
      comments: p.comments,
      par: parOf(p),
      username,
      me,
      streak,
      stats,
      nextAt: startOf(t) + DAY_MS,
    });
  } catch (error) {
    console.error('init failed', error);
    return c.json(
      fail(error instanceof Error ? error.message : 'init failed'),
      400
    );
  }
});

api.post('/solve', async (c) => {
  const username = await reddit.getCurrentUsername();
  if (!username) return c.json(fail('Log in to save your solve.'), 401);
  const body: unknown = await c.req.json();
  if (
    !body ||
    typeof body !== 'object' ||
    !('votes' in body) ||
    !('taps' in body)
  )
    return c.json(fail('bad request'), 400);
  const { votes, taps } = body;
  if (!Array.isArray(votes) || typeof taps !== 'number')
    return c.json(fail('bad request'), 400);
  const n = threadOfPost();
  const p = puzzleFor(n);
  const v = votes.map(Number);
  if (!isSolved(p.comments, v))
    return c.json(fail('That thread is not all true yet.'), 400);
  const par = parOf(p);
  const fairTaps = Math.max(par, Math.min(999, Math.floor(taps)));
  const { me, streak } = await recordSolve(n, username, v, fairTaps);
  return c.json<SolveResponse>({
    type: 'solve',
    me,
    streak,
    stats: await getStats(n),
  });
});

api.get('/leaderboard', async (c) => {
  const n = threadOfPost();
  return c.json<LeaderboardResponse>({
    type: 'leaderboard',
    n,
    leaders: await leaders(n),
  });
});

// The player's result becomes a real comment under the real thread.
api.post('/comment', async (c) => {
  const username = await reddit.getCurrentUsername();
  const postId = context.postId;
  if (!username || !postId) return c.json(fail('Log in to comment.'), 401);
  const n = threadOfPost();
  const me = await getResult(n, username);
  if (!me) return c.json(fail('Solve the thread first.'), 400);
  const p = puzzleFor(n);
  const up = me.votes.filter((x) => x === 1).length;
  const down = me.votes.filter((x) => x === -1).length;
  const par = parOf(p);
  const verdict = me.taps <= par ? 'Clean solve' : 'Solved';
  const text = `Sort by True #${n} (${WEEKDAYS[weekdayOf(n)]}) ${'▲'.repeat(up)}${'▼'.repeat(down)}\n\n${verdict} in ${me.taps} move${me.taps === 1 ? '' : 's'}, best possible ${par}. Every comment true.`;
  try {
    await reddit.submitComment({ id: postId, text, runAs: 'USER' });
    return c.json<CommentResponse>({
      type: 'comment',
      ok: true,
      message: 'Posted to the thread.',
    });
  } catch (error) {
    console.error('comment failed', error);
    return c.json<CommentResponse>({
      type: 'comment',
      ok: false,
      message: 'Could not post. Copied instead.',
    });
  }
});
