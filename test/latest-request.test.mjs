import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLatestRequestTracker } from '../public/latest-request.js';

test('só a requisição mais recente pode ser exibida', () => {
  const tracker = createLatestRequestTracker();
  const slowThirtyDays = tracker.begin();
  const fastToday = tracker.begin();

  assert.equal(tracker.isLatest(fastToday), true);
  assert.equal(tracker.isLatest(slowThirtyDays), false);
});
