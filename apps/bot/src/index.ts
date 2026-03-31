import 'dotenv/config';
import { App } from '@microsoft/teams.apps';
import { initScheduler } from './scheduler';

const app = new App();

// All slash commands arrive as 'message' activities with text set to the command string
// Teams SDK v2 routes ALL commands through this handler — commandLists in manifest only provides autocomplete hints
app.on('message', async ({ activity, send }) => {
  const text = (activity.text ?? '').trim();

  if (text.startsWith('/give')) {
    // Phase 2: dispatch to give handler
    await send('Give command coming in Phase 2!');
    return;
  }

  if (text.startsWith('/status')) {
    // Phase 2: dispatch to status handler
    await send('Status command coming in Phase 2!');
    return;
  }

  if (text.startsWith('/help')) {
    // Phase 2: dispatch to help handler
    await send('Help command coming in Phase 2!');
    return;
  }

  if (text.startsWith('/convert')) {
    // Phase 2: dispatch to convert handler
    await send('Convert command coming in Phase 2!');
    return;
  }

  if (text.startsWith('/praise')) {
    // Phase 3: dispatch to praise handler
    await send('Praise command coming in Phase 3!');
    return;
  }

  // Per D-12: warm and concise, per D-13: actionable guidance
  await send("Hmm, I don't know that one. Try /help to see what I can do!");
});

(async () => {
  const port = parseInt(process.env.PORT ?? '3978');
  await initScheduler();
  await app.start(port);
  console.log(`Briq bot running on port ${port}`);
})();

export { app };
