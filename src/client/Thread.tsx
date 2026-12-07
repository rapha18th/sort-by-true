import { useLayoutEffect, useRef } from 'react';
import { text, truths, view } from '../shared/engine';
import type { Comment } from '../shared/engine';

type Props = {
  comments: Comment[];
  votes: number[];
  onVote: (i: number, dir: number) => void;
};

// Renders the thread in score order and slides comments to their new places (FLIP).
export function Thread({ comments, votes, onVote }: Props) {
  const v = view(comments, votes);
  const t = truths(comments, votes);
  const els = useRef(new Map<number, HTMLDivElement>());
  const tops = useRef(new Map<number, number>());
  const orderKey = v.order.join(',');

  useLayoutEffect(() => {
    for (const [i, el] of els.current) {
      const now = el.offsetTop;
      const was = tops.current.get(i);
      if (was !== undefined && was !== now)
        el.animate(
          [{ transform: `translateY(${was - now}px)` }, { transform: 'none' }],
          {
            duration: 320,
            easing: 'cubic-bezier(.2,.8,.2,1)',
          }
        );
      tops.current.set(i, now);
    }
  }, [orderKey]);

  return (
    <section className="thread relative">
      {v.order.map((i) => {
        const c = comments[i];
        if (!c) return null;
        const vote = votes[i] ?? 0;
        const ok = t[i] ?? false;
        return (
          <div
            key={i}
            ref={(el) => {
              if (el) els.current.set(i, el);
              else els.current.delete(i);
            }}
            className={'c' + (ok ? ' t' : '')}
          >
            <div className="vote">
              <button
                className={'u' + (vote === 1 ? ' on' : '')}
                aria-label={`Upvote u/${c.user}`}
                onClick={() => onVote(i, 1)}
              >
                ▲
              </button>
              <span
                className={
                  'score' + (vote === 1 ? ' up' : vote === -1 ? ' down' : '')
                }
              >
                {v.scores[i]}
              </span>
              <button
                className={'d' + (vote === -1 ? ' on' : '')}
                aria-label={`Downvote u/${c.user}`}
                onClick={() => onVote(i, -1)}
              >
                ▼
              </button>
            </div>
            <div className="body">
              <div className="meta">
                <span className="user">u/{c.user}</span>
                <span>· {c.age}h</span>
              </div>
              <div className="say">{text(c.stmt, comments)}</div>
            </div>
            <span key={String(ok)} className="verdict flip">
              {ok ? '✓ true' : '✗ false'}
            </span>
          </div>
        );
      })}
    </section>
  );
}
