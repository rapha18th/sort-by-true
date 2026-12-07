import './index.css';

import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { showToast } from '@devvit/web/client';
import { tap, truths } from '../shared/engine';
import type { Comment } from '../shared/engine';
import type {
  InitResponse,
  Leader,
  MyResult,
  Stats,
  Streak,
} from '../shared/api';
import { getInit, getLeaders, postComment, postSolve } from './api';
import { Thread } from './Thread';
import { TUTORIAL, coachLine } from './tutorial';

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // private mode: progress lives only in memory
    }
  },
};

type Mode = 'learn' | 'today';

const LEARN_KEY = 'sbt:learn';

type Progress = { votes: number[]; history: number[][]; taps: number };

const fresh = (n: number): Progress => ({
  votes: Array<number>(n).fill(0),
  history: [],
  taps: 0,
});

function loadProgress(key: string, n: number): Progress {
  const raw = store.get(key);
  if (!raw) return fresh(n);
  try {
    const p: unknown = JSON.parse(raw);
    if (
      p &&
      typeof p === 'object' &&
      'votes' in p &&
      'taps' in p &&
      Array.isArray(p.votes) &&
      p.votes.length === n
    )
      return {
        votes: p.votes.map(Number),
        history: [],
        taps: Number(p.taps) || 0,
      };
  } catch {
    // ignore
  }
  return fresh(n);
}

function shareLine(
  n: number | 'Learn',
  votes: number[],
  taps: number,
  par: number
) {
  const up = votes.filter((x) => x === 1).length;
  const down = votes.filter((x) => x === -1).length;
  return `Sort by True ${n === 'Learn' ? 'tutorial' : '#' + n} ${'▲'.repeat(up)}${'▼'.repeat(down)} ${taps}/${par}`;
}

function verdictOf(taps: number, par: number) {
  return taps <= par
    ? 'Clean solve.'
    : taps <= par + 2
      ? 'Solved.'
      : 'Solved, eventually.';
}

function useCountdown(to: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const ms = Math.max(0, to - now);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${m}m`;
}

function Histogram({
  stats,
  mine,
  par,
}: {
  stats: Stats;
  mine: number;
  par: number;
}) {
  const keys = Object.keys(stats.hist).map(Number);
  const lo = Math.min(par, mine, ...keys);
  const hi = Math.max(par + 3, mine, ...keys);
  const cols: number[] = [];
  for (let k = lo; k <= Math.min(hi, lo + 11); k++) cols.push(k);
  const max = Math.max(1, ...cols.map((k) => stats.hist[String(k)] ?? 0));
  return (
    <div
      className="hist"
      aria-label="Votes used by everyone who solved this thread"
    >
      {cols.map((k) => (
        <div
          key={k}
          className={
            'col' + (k === mine ? ' me' : '') + (k === par ? ' par' : '')
          }
        >
          <div
            className="b"
            style={{ height: `${((stats.hist[String(k)] ?? 0) / max) * 100}%` }}
          />
          <span className="k">{k}</span>
        </div>
      ))}
    </div>
  );
}

function Win(props: {
  n: number;
  par: number;
  me: MyResult;
  stats: Stats;
  streak: Streak;
  nextAt: number;
  isToday: boolean;
  loggedIn: boolean;
}) {
  const { n, par, me, stats, streak, nextAt, isToday, loggedIn } = props;
  const next = useCountdown(nextAt);
  const [board, setBoard] = useState<Leader[] | null>(null);
  const [posting, setPosting] = useState(false);
  const line = shareLine(n, me.votes, me.taps, par);
  const copy = () => {
    const done = navigator.clipboard?.writeText(line);
    if (!done) return showToast(line);
    void done.then(() => showToast('Copied')).catch(() => showToast(line));
  };
  const comment = async () => {
    setPosting(true);
    try {
      const r = await postComment(n);
      if (r.ok) showToast(r.message);
      else copy();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not post');
    } finally {
      setPosting(false);
    }
  };
  const toggleBoard = async () => {
    if (board) return setBoard(null);
    try {
      setBoard((await getLeaders()).leaders);
    } catch {
      showToast('Leaderboard unavailable');
    }
  };
  return (
    <div className="win">
      <div className="head">
        <div className="badge">✓</div>
        <div>
          <h2>All true. {verdictOf(me.taps, par)}</h2>
          <div className="sm">
            {me.taps} move{me.taps === 1 ? '' : 's'}, best possible {par}
            {loggedIn && me.order > 0
              ? ` · #${me.order} to solve thread #${n}`
              : ''}
          </div>
        </div>
      </div>
      <div className="facts">
        <div className="fact">
          <b>{stats.solvers}</b>
          <span>solved</span>
        </div>
        <div className="fact">
          <b>{streak.current}</b>
          <span>day streak</span>
        </div>
        <div className="fact">
          <b>{streak.best}</b>
          <span>best</span>
        </div>
      </div>
      {stats.solvers > 0 && (
        <Histogram stats={stats} mine={me.taps} par={par} />
      )}
      <div className="share">{line}</div>
      <div className="row">
        {loggedIn && (
          <button
            className="btn primary"
            disabled={posting}
            onClick={() => void comment()}
          >
            Comment this line
          </button>
        )}
        <button className="btn" onClick={copy}>
          Copy
        </button>
        {loggedIn && (
          <button className="btn" onClick={() => void toggleBoard()}>
            {board ? 'Hide' : 'Leaderboard'}
          </button>
        )}
      </div>
      {board && (
        <ol className="board">
          {board.length === 0 && <li>Nobody yet.</li>}
          {board.map((l, i) => (
            <li key={l.user}>
              <span>
                {i + 1}. u/{l.user}
              </span>
              <span>{l.taps}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="sm" style={{ marginTop: 10 }}>
        {isToday
          ? next === '0h 0m'
            ? 'The next thread is up. Reopen the post.'
            : `Next thread in ${next}.`
          : 'Archive thread. Streaks grow on the day.'}
      </div>
    </div>
  );
}

export function App() {
  const [data, setData] = useState<InitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(() =>
    (globalThis as { SBT_START?: string }).SBT_START === 'learn' ||
    !store.get('sbt:learned')
      ? 'learn'
      : 'today'
  );
  const [progs, setProgs] = useState<Record<string, Progress>>({});
  const [me, setMe] = useState<MyResult | null>(null);
  const [stats, setStats] = useState<Stats>({ solvers: 0, hist: {} });
  const [streak, setStreak] = useState<Streak>({
    current: 0,
    best: 0,
    last: 0,
  });

  useEffect(() => {
    getInit()
      .then((d) => {
        setData(d);
        // Returning players skip the tutorial even when this webview
        // forgot the local flag (Reddit's app clears it).
        const returning = d.me !== null || d.streak.best > 0;
        if (returning) store.set('sbt:learned', '1');
        if (returning && (globalThis as { SBT_START?: string }).SBT_START !== 'learn')
          setMode('today');
        setMe(d.me);
        setStats(d.stats);
        setStreak(d.streak);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Could not load the thread')
      );
  }, []);

  const comments: Comment[] =
    mode === 'learn' || !data ? TUTORIAL.comments : data.comments;
  const par = mode === 'learn' || !data ? TUTORIAL.par : data.par;
  const key = mode === 'learn' || !data ? LEARN_KEY : `sbt:${data.n}`;

  const lockedMe = mode === 'today' ? me : null;
  const prog: Progress =
    progs[key] ??
    (mode === 'today' && data?.me
      ? { votes: data.me.votes, history: [], taps: data.me.taps }
      : key === LEARN_KEY
        ? fresh(comments.length)
        : loadProgress(key, comments.length));

  const t = truths(comments, prog.votes);
  const nTrue = t.filter(Boolean).length;
  const solved =
    nTrue === comments.length && prog.votes.length === comments.length;

  const update = (next: Progress) => {
    setProgs((all) => ({ ...all, [key]: next }));
    if (key !== LEARN_KEY)
      store.set(key, JSON.stringify({ votes: next.votes, taps: next.taps }));
    if (!truths(comments, next.votes).every(Boolean)) return;
    // Daily solves are saved by the effect below, once per thread.
    if (mode === 'learn') store.set('sbt:learned', '1');
  };

  const onVote = (i: number, dir: number) => {
    if (solved || lockedMe) return;
    const votes = [...prog.votes];
    votes[i] = tap(votes[i] ?? 0, dir);
    update({
      votes,
      history: [...prog.history, prog.votes],
      taps: prog.taps + 1,
    });
  };

  const undo = () => {
    const prev = prog.history[prog.history.length - 1];
    if (!prev || solved) return;
    update({
      votes: prev,
      history: prog.history.slice(0, -1),
      taps: prog.taps + 1,
    });
  };

  const reset = () => {
    if (lockedMe) return;
    // Moves carry over on daily threads, so a reset cannot buy a cleaner score.
    update({
      ...fresh(comments.length),
      taps: mode === 'learn' ? 0 : prog.taps,
    });
  };

  // Save a solved daily thread once: right after the solve, or on the next open if a save never landed.
  const retried = useRef<string | null>(null);
  useEffect(() => {
    if (mode !== 'today' || !data?.username || !solved || me) return;
    if (retried.current === key) return;
    retried.current = key;
    postSolve(data.n, prog.votes, prog.taps)
      .then((r) => {
        setMe(r.me);
        setStats(r.stats);
        setStreak(r.streak);
      })
      .catch((e: unknown) =>
        showToast(e instanceof Error ? e.message : 'Could not save your solve')
      );
  }, [mode, data, solved, me, key, prog.votes, prog.taps]);
  const shownMe: MyResult | null =
    me ??
    (mode === 'today' && solved
      ? { taps: prog.taps, votes: prog.votes, order: 0 }
      : null);

  if (error) return <div className="center">{error}</div>;
  // Wait for the server before choosing tutorial or today, so returning
  // players never see the tutorial flash.
  if (!data && (globalThis as { SBT_START?: string }).SBT_START !== 'learn')
    return <div className="center">Loading the thread…</div>;

  const isLearn = mode === 'learn';
  const n = data?.n ?? 0;
  const archive = data && data.n < data.today;

  return (
    <main className={'wrap' + (solved ? ' solved' : '')}>
      <div className="top">
        <div className="brand">
          r/SortBy<span>True</span>
        </div>
      </div>
      <nav className="tabs" aria-label="Choose a thread">
        <button
          className={'tab' + (isLearn ? ' on' : '')}
          aria-pressed={isLearn}
          onClick={() => {
            setProgs(({ [LEARN_KEY]: _, ...rest }) => rest);
            setMode('learn');
          }}
        >
          How to play
        </button>
        <button
          className={'tab' + (!isLearn ? ' on' : '')}
          aria-pressed={!isLearn}
          disabled={!data}
          onClick={() => setMode('today')}
        >
          {data
            ? data.n === data.today
              ? `Today · #${n}`
              : `Thread #${n}`
            : 'Loading…'}
        </button>
      </nav>

      <article className="post">
        <div className="sub">
          {isLearn ? TUTORIAL.sub : (data?.sub ?? '')} ·{' '}
          {isLearn ? 'tutorial' : `daily thread #${n}`}
        </div>
        <h1>
          {isLearn ? TUTORIAL.title : (data?.title ?? 'Loading the thread…')}
        </h1>
        <p className="rule">
          Make every claim <b>true</b>. Your only move is the vote.
        </p>
        {isLearn && (
          <ul className="howto">
            <li>
              <b>▲</b> adds 1, <b>▼</b> takes 1 away. Tap a lit arrow again to
              take the vote back.
            </li>
            <li>
              Highest score goes on top. On a tie, the older comment wins (9h
              beats 4h).
            </li>
          </ul>
        )}
        {!isLearn && archive && (
          <div className="archive">
            From the archive. Today's thread is #{data.today}.
          </div>
        )}
      </article>

      <div className="bar">
        <span className="sort">Sort: Top · ties: older first</span>
        <span className="meter">
          <b>{nTrue}</b> of {comments.length} true · moves <b>{prog.taps}</b> ·
          best {par}
        </span>
      </div>

      {isLearn && !solved && (
        <div className="coach">
          <b>Try it:</b> {coachLine(prog.votes)}
          {data && (
            <button className="skip" onClick={() => setMode('today')}>
              Skip to thread #{n} →
            </button>
          )}
        </div>
      )}

      {(isLearn || data) && (
        <Thread
          key={key}
          comments={comments}
          votes={prog.votes}
          onVote={onVote}
        />
      )}

      {!solved && (
        <div className="tools">
          <button
            className="btn"
            onClick={undo}
            disabled={!prog.history.length}
          >
            Undo
          </button>
          <button
            className="btn"
            onClick={reset}
            disabled={prog.votes.every((x) => x === 0)}
          >
            Start over
          </button>
        </div>
      )}

      {isLearn && solved && (
        <div className="win">
          <div className="head">
            <div className="badge">✓</div>
            <div>
              <h2>That's the whole game.</h2>
              <div className="sm">
                Every comment true, in {prog.taps} votes. The daily threads get
                longer and meaner as the week goes on.
              </div>
            </div>
          </div>
          <div className="row">
            {data && (
              <button className="btn primary" onClick={() => setMode('today')}>
                Play thread #{n}
              </button>
            )}
            <button className="btn" onClick={reset}>
              Replay tutorial
            </button>
          </div>
        </div>
      )}

      {!isLearn && data && solved && shownMe && (
        <Win
          n={n}
          par={par}
          me={shownMe}
          stats={stats}
          streak={streak}
          nextAt={data.nextAt}
          isToday={data.n === data.today}
          loggedIn={!!data.username}
        />
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
