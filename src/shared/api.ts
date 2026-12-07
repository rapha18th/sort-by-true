import type { Comment } from './engine';

export type MyResult = { taps: number; votes: number[]; order: number };

export type Streak = { current: number; best: number; last: number };

export type Stats = {
  solvers: number;
  // Number of votes used -> how many players solved with that many.
  hist: Record<string, number>;
};

export type InitResponse = {
  type: 'init';
  n: number;
  today: number;
  weekday: number;
  title: string;
  sub: string;
  comments: Comment[];
  par: number;
  username: string | null;
  me: MyResult | null;
  streak: Streak;
  stats: Stats;
  nextAt: number;
};

export type SolveRequest = { n: number; votes: number[]; taps: number };

export type SolveResponse = {
  type: 'solve';
  me: MyResult;
  streak: Streak;
  stats: Stats;
};

export type Leader = { user: string; taps: number };
export type LeaderboardResponse = {
  type: 'leaderboard';
  n: number;
  leaders: Leader[];
};

export type CommentRequest = { n: number };
export type CommentResponse = { type: 'comment'; ok: boolean; message: string };

export type ErrorResponse = { status: 'error'; message: string };
