/**
 * Handle the /help command.
 * Shows all available bot commands with descriptions, ordered by frequency of use.
 * Per UI-SPEC surface 7 (INFO-03).
 */
export async function handleHelp(
  send: (text: string) => void | Promise<void>,
): Promise<void> {
  const text = [
    "Here's what I can do:",
    '',
    '/give [number] to @person for [reason] — send appreciation',
    '/status — see your balance',
    '/convert [number] — turn received briqs into giveable ones',
    '/help — show this list',
  ].join('\n');

  await send(text);
}
