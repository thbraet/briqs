import autocannon from 'autocannon';

const BOT_URL = process.env.BOT_URL ?? 'http://localhost:3978';
const HEALTH_PORT = process.env.HEALTH_PORT ?? '3979';
const CONNECTIONS = parseInt(process.env.LOAD_CONNECTIONS ?? '20', 10);
const DURATION = parseInt(process.env.LOAD_DURATION ?? '15', 10);
const TARGET_P95_MS = 5000;

async function run() {
  // Target the health endpoint — avoids HMAC signature requirement on /api/messages.
  // This validates HTTP round-trip latency of the bot process under concurrent load.
  // NOTE: This is a proxy metric for SC-2 (5s p95 response). It confirms the bot
  // process can handle concurrent HTTP requests within the Teams timeout window.
  // Real Teams command latency (including HMAC validation, SDK message parsing,
  // database queries, and response formatting) must be validated manually by
  // sending commands from Teams and observing response times. See VALIDATION.md
  // "Manual-Only Verifications" for SC-2 instructions.
  const url = `http://${new URL(BOT_URL).hostname}:${HEALTH_PORT}/health`;

  console.log(`Load test: ${CONNECTIONS} connections for ${DURATION}s against ${url}`);
  console.log(`Target: p95 < ${TARGET_P95_MS}ms`);
  console.log(`NOTE: This tests HTTP capacity, not full Teams command processing.\n`);

  const result = await autocannon({
    url,
    connections: CONNECTIONS,
    duration: DURATION,
    method: 'GET',
  });

  console.log('Requests/sec:', result.requests.average);
  console.log('Latency p50 (ms):', result.latency.p50);
  console.log('Latency p95 (ms):', result.latency.p97_5);
  console.log('Latency p99 (ms):', result.latency.p99);
  console.log('Non-2xx responses:', result.non2xx);
  console.log('Errors:', result.errors);

  if (result.latency.p97_5 > TARGET_P95_MS) {
    console.error(`\nFAIL: p95 latency (${result.latency.p97_5}ms) exceeds ${TARGET_P95_MS}ms target`);
    process.exit(1);
  } else {
    console.log(`\nPASS: p95 latency (${result.latency.p97_5}ms) within ${TARGET_P95_MS}ms target`);
  }

  if (result.non2xx > 0) {
    console.warn(`WARNING: ${result.non2xx} non-2xx responses detected`);
  }
}

run().catch((err) => {
  console.error('Load test error:', err);
  process.exit(1);
});
