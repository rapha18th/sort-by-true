import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createThreadPost, today } from '../core/thread';

export const menu = new Hono();

// Mods can post today's thread by hand. A second press posts a fresh copy.
menu.post('/post-create', async (c) => {
  try {
    const post = await createThreadPost(today(), true);
    if (!post)
      return c.json<UiResponse>(
        { showToast: "Today's thread is already up." },
        200
      );
    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});
