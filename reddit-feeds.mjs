// Reads each community separately so one missing or private community cannot hide the others.
// Requests are spaced out because Reddit refuses feed requests sent close together.
export function createRedditFeeds({ scanFeed, gapMs = 2_100, log = console.log, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  let queue = Promise.resolve();
  let started = false;

  function paced(task) {
    const result = queue.then(async () => {
      if (started) await wait(gapMs);
      started = true;
      return task();
    });
    queue = result.catch(() => {});
    return result;
  }

  return async function scanCommunities(names, buildUrl) {
    const passes = [];
    let readable = 0;
    let firstError;
    for (const name of names) {
      try {
        passes.push(...await paced(() => scanFeed(buildUrl(name))));
        readable += 1;
      } catch (error) {
        firstError ??= error;
        log(`  r/${name}: ${error.message}`);
        if (error.status === 429) {
          // Respect the rate limit: stop asking until the next scan.
          firstError = error;
          break;
        }
      }
    }
    if (!readable) throw firstError;
    return passes;
  };
}
