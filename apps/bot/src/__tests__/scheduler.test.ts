import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { scheduleGroupReset, removeGroupSchedule, getScheduledJobCount, stopAllJobs } from '../scheduler/group-reset';

// Mock node-cron to avoid real timers in tests
vi.mock('node-cron', () => ({
  default: {
    schedule: vi.fn(() => ({
      stop: vi.fn(),
    })),
  },
}));

// Mock @briqs/services to avoid DB dependency in unit tests
vi.mock('@briqs/services', () => ({
  runDailyReset: vi.fn(),
}));

describe('scheduler', () => {
  beforeEach(() => {
    stopAllJobs();
  });

  afterEach(() => {
    stopAllJobs();
  });

  it('scheduleGroupReset registers a job and increments count', () => {
    scheduleGroupReset({ id: 'group-1', timezone: 'Europe/Amsterdam' });
    expect(getScheduledJobCount()).toBe(1);
  });

  it('scheduleGroupReset for same group replaces existing job', () => {
    scheduleGroupReset({ id: 'group-1', timezone: 'Europe/Amsterdam' });
    scheduleGroupReset({ id: 'group-1', timezone: 'America/New_York' });
    expect(getScheduledJobCount()).toBe(1);
  });

  it('multiple groups get independent jobs', () => {
    scheduleGroupReset({ id: 'group-1', timezone: 'Europe/Amsterdam' });
    scheduleGroupReset({ id: 'group-2', timezone: 'America/New_York' });
    scheduleGroupReset({ id: 'group-3', timezone: 'Asia/Tokyo' });
    expect(getScheduledJobCount()).toBe(3);
  });

  it('removeGroupSchedule removes a specific job', () => {
    scheduleGroupReset({ id: 'group-1', timezone: 'Europe/Amsterdam' });
    scheduleGroupReset({ id: 'group-2', timezone: 'America/New_York' });
    removeGroupSchedule('group-1');
    expect(getScheduledJobCount()).toBe(1);
  });

  it('removeGroupSchedule for non-existent group is a no-op', () => {
    expect(() => removeGroupSchedule('non-existent')).not.toThrow();
  });

  it('stopAllJobs clears all jobs', () => {
    scheduleGroupReset({ id: 'group-1', timezone: 'Europe/Amsterdam' });
    scheduleGroupReset({ id: 'group-2', timezone: 'America/New_York' });
    stopAllJobs();
    expect(getScheduledJobCount()).toBe(0);
  });
});
