import type {
  CommentResponse,
  InitResponse,
  LeaderboardResponse,
  SolveResponse,
} from '../shared/api';

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    path,
    body === undefined
      ? undefined
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
  );
  const data: unknown = await res.json();
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'message' in data
        ? String(data.message)
        : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  // Responses come from our own typed server routes.
  return data as T;
}

export const getInit = () => call<InitResponse>('/api/init');
export const postSolve = (n: number, votes: number[], taps: number) =>
  call<SolveResponse>('/api/solve', { n, votes, taps });
export const getLeaders = () => call<LeaderboardResponse>('/api/leaderboard');
export const postComment = (n: number) =>
  call<CommentResponse>('/api/comment', { n });
