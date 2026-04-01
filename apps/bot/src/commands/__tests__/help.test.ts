import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleHelp } from '../help';

describe('handleHelp', () => {
  let mockSend: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockSend = vi.fn();
  });

  it('reply contains /give command entry', async () => {
    await handleHelp(mockSend);

    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toContain('/give [number] to @person');
  });

  it('reply contains /status command entry', async () => {
    await handleHelp(mockSend);

    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toContain('/status');
  });

  it('reply contains /convert command entry', async () => {
    await handleHelp(mockSend);

    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toContain('/convert [number]');
  });

  it('reply contains /help command entry', async () => {
    await handleHelp(mockSend);

    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toContain('/help');
  });

  it('reply starts with the expected header', async () => {
    await handleHelp(mockSend);

    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toMatch(/^Here's what I can do:/);
  });

  it('commands appear in correct order: /give before /status before /convert before /help', async () => {
    await handleHelp(mockSend);

    const reply: string = mockSend.mock.calls[0][0];
    const givePos = reply.indexOf('/give');
    const statusPos = reply.indexOf('/status');
    const convertPos = reply.indexOf('/convert');
    const helpPos = reply.lastIndexOf('/help');
    expect(givePos).toBeLessThan(statusPos);
    expect(statusPos).toBeLessThan(convertPos);
    expect(convertPos).toBeLessThan(helpPos);
  });
});
