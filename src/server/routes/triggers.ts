import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { createThreadPost, today } from '../core/thread';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const post = await createThreadPost(today());
    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: post ? `Posted thread ${post.id}` : 'Thread already posted',
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Failed to create post' },
      400
    );
  }
});
