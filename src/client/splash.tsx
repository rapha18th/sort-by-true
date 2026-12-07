import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { text, truths } from '../shared/engine';
import { WEEKDAY_NAMES } from '../shared/daily';
import type { InitResponse } from '../shared/api';
import { getInit } from './api';

export const Splash = () => {
  const [d, setD] = useState<InitResponse | null>(null);
  useEffect(() => {
    getInit()
      .then(setD)
      .catch(() => undefined);
  }, []);
  const t = d
    ? truths(
        d.comments,
        d.comments.map(() => 0)
      )
    : [];
  const lying = t.filter((x) => !x).length;
  // Tease with the liars first: red borders are the hook.
  const teaser = d
    ? [...d.comments.keys()]
        .sort((a, b) => Number(t[a]) - Number(t[b]))
        .slice(0, 2)
    : [];
  const open = (e: MouseEvent, entry: 'game' | 'learn') =>
    requestExpandedMode(e.nativeEvent, entry);
  return (
    <div className="splash">
      <div className="brand">
        r/SortBy<span>True</span>
        {d && (
          <span className="tag">
            #{d.n} · {WEEKDAY_NAMES[d.weekday]}
          </span>
        )}
      </div>
      <div className="hook">
        {d?.me
          ? `You made all ${d.comments.length} true in ${d.me.taps} moves.`
          : d
            ? `${d.comments.length} comments. ${lying} of them are lying.`
            : 'The comments are lying. Your only move is the vote.'}
      </div>
      <ol className="steps">
        <li>
          <b>1</b>Vote ▲ or ▼ on any comment.
        </li>
        <li>
          <b>2</b>The thread re-sorts by score.
        </li>
        <li>
          <b>3</b>Make every claim <em>true</em>.
        </li>
      </ol>
      {d && (
        <div className="mini">
          {teaser.map((i) => {
            const c = d.comments[i];
            if (!c) return null;
            return (
              <div key={c.user} className={'c' + (t[i] ? ' t' : '')}>
                <div className="body">
                  <div className="meta">
                    <span className="user">u/{c.user}</span>
                    <span>· {c.base} points</span>
                  </div>
                  <div className="say">{text(c.stmt, d.comments)}</div>
                </div>
                <span className="verdict">{t[i] ? '✓ true' : '✗ false'}</span>
              </div>
            );
          })}
        </div>
      )}
      <div className="ctas">
        <button className="btn primary cta" onClick={(e) => open(e, 'game')}>
          {d?.me ? 'See your solve' : `▶ Play${d ? ` thread #${d.n}` : ''}`}
        </button>
        <button className="btn cta2" onClick={(e) => open(e, 'learn')}>
          How to play
        </button>
      </div>
      {d && (
        <div className="foot">
          {d.stats.solvers} solved{d.n === d.today ? ' today' : ''}
          {d.streak.current ? ` · your streak ${d.streak.current}` : ''}
        </div>
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
