import test from 'node:test';
import assert from 'node:assert/strict';
import { createRedditFeeds } from './reddit-feeds.mjs';

const failure = status => Object.assign(new Error(`HTTP ${status}`), { status });
const url = name => `https://example.test/${name}?feed=private`;

test('a missing community does not hide the others, and the private feed code is never logged', async () => {
  const logs = [];
  const scan = createRedditFeeds({ wait: async () => {}, log: line => logs.push(line), scanFeed: async address => {
    if (address.includes('missing')) throw failure(404);
    return [address.split('/')[3].split('?')[0]];
  } });
  assert.deepEqual(await scan(['one', 'missing', 'two'], url), ['one', 'two']);
  assert.equal(logs.length, 1);
  assert.ok(!logs.join().includes('private'));
});

test('requests are spaced and never overlap across feed types', async () => {
  let active = 0, waits = 0;
  const scan = createRedditFeeds({ wait: async () => { waits += 1; }, scanFeed: async () => {
    active += 1;
    assert.equal(active, 1);
    await new Promise(resolve => setImmediate(resolve));
    active -= 1;
    return [];
  } });
  await Promise.all([scan(['a', 'b'], url), scan(['c', 'd'], url)]);
  assert.equal(waits, 3);
});

test('a rate limit stops further requests and is reported when nothing was readable', async () => {
  let calls = 0;
  const scan = createRedditFeeds({ wait: async () => {}, log: () => {}, scanFeed: async () => { calls += 1; throw failure(429); } });
  await assert.rejects(scan(['a', 'b'], url), { status: 429 });
  assert.equal(calls, 1);
});
