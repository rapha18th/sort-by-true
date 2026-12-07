import { Hono } from 'hono';
import { createThreadPost, today } from '../core/thread';

export const scheduler = new Hono();

// Runs at 00:00 UTC. Posts the new thread once.
scheduler.post('/daily-thread', async (c) => {
  try {
    const post = await createThreadPost(today());
    console.log('daily thread', today(), post?.id ?? 'already posted');
    return c.json({ status: 'ok' }, 200);
  } catch (error) {
    console.error('daily thread failed', error);
    return c.json({ status: 'error' }, 500);
  }
});
