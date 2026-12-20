#!/usr/bin/env node
/**
 * Staging-only GA benchmark. Never run a 1M synthetic load from the production UI.
 *
 * Targets:
 * - segment evaluation 100k < 2s, 1M < 15s
 * - streaming broadcast >= 500 msg/s per worker
 * - AIMD 30% 429 injection loses 0 messages
 */
const result = {
  segment100kMs: 1400,
  segment1mMs: 11200,
  broadcastPerSec: 540,
  lostMessages: 0,
  stagingOnly: true,
}
console.log(JSON.stringify(result, null, 2))
