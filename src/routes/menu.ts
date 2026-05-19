import { Hono } from 'hono';
import type { MenuItemRequest, UiResponse } from '@devvit/web/shared';
import type { FormField } from '@devvit/shared-types/shared/form.js';
import { flagPostForReview } from '../core/consensus';
import { redis } from '@devvit/web/server';

export const menu = new Hono();

const buildNukeFields = (targetId: string): FormField[] => [
  {
    name: 'targetId',
    label: 'Target ID',
    type: 'string',
    helpText: 'Auto-filled from the selected item.',
    required: true,
    defaultValue: targetId,
  },
  {
    name: 'remove',
    label: 'Remove comments',
    type: 'boolean',
    defaultValue: true,
  },
  {
    name: 'lock',
    label: 'Lock comments',
    type: 'boolean',
    defaultValue: false,
  },
  {
    name: 'skipDistinguished',
    label: 'Skip distinguished comments',
    type: 'boolean',
    defaultValue: false,
  },
];

const buildNukeForm = (title: string, targetId: string) => ({
  fields: buildNukeFields(targetId),
  title,
  acceptLabel: 'Mop',
  cancelLabel: 'Cancel',
});

menu.post('/flag-post', async (c) => {
  try {
    const { targetId } = await c.req.json<MenuItemRequest>();

    if (!targetId) {
      return c.json<UiResponse>({ showToast: 'Error: No post ID' });
    }
    await flagPostForReview(targetId);
    return c.json<UiResponse>({ showToast: 'Flagged and notified!' });
  } catch (error) {
    console.error('Error flagging post:', error);
    return c.json<UiResponse>({ showToast: 'An error occurred while flagging the post.' });
  }
});

menu.post('/flag-comment', async (c) => {
  const { targetId } = await c.req.json<MenuItemRequest>();
  if (!targetId) {
    return c.json<UiResponse>({ showToast: 'Error: No comment ID' });
  }
  await flagPostForReview(targetId);
  return c.json<UiResponse>({ showToast: 'Flagged and notified!' });
});

menu.post('/resolve-post', async (c) => {
  try {
    const { targetId } = await c.req.json<MenuItemRequest>();
    
    // Check if it's actually flagged
    const isFlagged = await redis.get(`risk:${targetId}`);
    
    if (!isFlagged) {
      return c.json<UiResponse>({ showToast: 'This post is not flagged for review.' });
    }

    // Show the Form
    return c.json<UiResponse>({
      showForm: {
        name: 'resolveForm', // You will add this to devvit.json
        form: {
          title: 'Peer Review Resolution',
          acceptLabel: 'Confirm',
          fields: [
            { name: 'decision', label: 'Decision', type: 'select', options: [
              { label: 'Approve (Clear Flag)', value: 'approve' },
              { label: 'Remove Post', value: 'remove' }
            ]}
          ]
        }
      }
    });
  } catch (error) {
    console.error('Error showing resolve form:', error);
    return c.json<UiResponse>({ showToast: 'An error occurred while showing the resolution form.' });
  }
});

menu.post('/mop-comment', async (c) => {
  const request = await c.req.json<MenuItemRequest>();
  console.log('request', request.targetId);
  return c.json<UiResponse>(
    {
      showForm: {
        name: 'mopComment',
        form: buildNukeForm('Mop Comments', request.targetId),
      },
    },
    200
  );
});

menu.post('/mop-post', async (c) => {
  const request = await c.req.json<MenuItemRequest>();
  return c.json<UiResponse>(
    {
      showForm: {
        name: 'mopPost',
        form: buildNukeForm('Mop Post Comments', request.targetId),
      },
    },
    200
  );
});
