import { describe, it, expect } from 'vitest';

describe('privacy guard', () => {
  it.todo('history API returns 404 for unauthenticated requests');
  it.todo('history API returns 404 for users not in the requested group');
  it.todo('history API never accepts userId as a URL parameter');
  it.todo('balance queries always derive userId from session');
});
