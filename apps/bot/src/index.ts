import 'dotenv/config';
import { createServer } from 'node:http';
import { App } from '@microsoft/teams.apps';
import type { IMessageReactionActivity } from '@microsoft/teams.api';
import { prisma } from '@briqs/db';
import { initScheduler } from './scheduler';
import { handleGive, handleGroupSelection } from './commands/give';
import { handleStatus } from './commands/status';
import { handleConvert, executeConvert } from './commands/convert';
import { handleHelp } from './commands/help';
import { handleInstall } from './notifications/onboarding';
import { handlePraise, handlePraiseReaction } from './commands/praise';
import { flushPendingMessages } from './notifications/dm';
import { getPending, clearPending } from './state/pending-selection';

// The SDK send() returns Promise<SentActivity>, but command handlers only need text-sending capability.
// Using a broad return type allows both the real SDK send and test mocks to be compatible.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SendFn = (text: string) => Promise<any>;

const app = new App();

// Install event: store conversation reference and send welcome DM
app.on('install.add', async ({ activity }) => {
  await handleInstall(app, activity);
});

// All slash commands arrive as 'message' activities with text set to the command string
// Teams SDK v2 routes ALL commands through this handler — commandLists in manifest only provides autocomplete hints
app.on('message', async ({ activity, send: _send }) => {
  const send = _send as unknown as SendFn;
  const text = (activity.text ?? '').trim();

  // Flush any pending messages for this user before processing their command
  const userConv = await prisma.userConversation.findUnique({ where: { userId: activity.from.id } });
  if (userConv) {
    const flushed = await flushPendingMessages(app, activity.from.id, userConv.conversationId);
    if (flushed > 0) console.log(`Delivered ${flushed} pending message(s) for ${activity.from.id}`);
  }

  // Check for pending multi-group selection (bare number reply) — must be BEFORE command routing
  const pending = getPending(activity.from.id);
  if (pending && /^\d+$/.test(text)) {
    if (pending.command === 'give') {
      await handleGroupSelection(app, activity, send);
    } else if (pending.command === 'convert') {
      const idx = parseInt(text, 10);
      if (idx < 1 || idx > pending.groups.length) {
        await send('Reply with just the number — 1, 2, 3... — to pick a group.');
        return;
      }
      const selected = pending.groups[idx - 1];
      clearPending(activity.from.id);
      await executeConvert(send, pending.senderId, selected.id, selected.name, pending.amount, activity.id);
    }
    return;
  }

  if (text.startsWith('/give')) {
    await handleGive(app, activity, send);
    return;
  }

  if (text.startsWith('/status')) {
    await handleStatus(activity, send);
    return;
  }

  if (text.startsWith('/convert')) {
    await handleConvert(activity, send);
    return;
  }

  if (text.startsWith('/help')) {
    await handleHelp(send);
    return;
  }

  if (text.startsWith('/praise')) {
    await handlePraise(app, activity, send);
    return;
  }

  // Unknown command (INFO-04) per UI-SPEC error table
  await send("Hmm, I don't know that one. Type /help to see what I can do.");
});

// Catch-all activity handler for emoji reactions on praise cards
// Teams SDK v2 has no named 'messageReaction' route — must use 'activity' catch-all
app.on('activity', async ({ activity }) => {
  if (activity.type !== 'messageReaction') return;
  const reactionActivity = activity as unknown as IMessageReactionActivity;
  await handlePraiseReaction(app, reactionActivity);
});

(async () => {
  const port = parseInt(process.env.PORT ?? '3978');

  // Health check HTTP server for Railway and other deployment health checks
  const healthPort = parseInt(process.env.HEALTH_PORT ?? String(port + 1));
  createServer((req, res) => {
    if (req.url === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', uptime: process.uptime() }));
    } else {
      res.writeHead(404);
      res.end();
    }
  }).listen(healthPort, () => {
    console.log(`Health check on port ${healthPort}`);
  });

  await initScheduler(app);
  await app.start(port);
  console.log(`Briq bot running on port ${port}`);
})();

export { app };
