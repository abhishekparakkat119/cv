/**
 * Phase 1 worker stub — outbox publisher / BullMQ consumers arrive in later phases.
 */
async function main() {
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: 'parakkat-os-worker',
      phase: 1,
      status: 'idle',
      message: 'Worker scaffold ready. Queue consumers start in Phase 7+.',
      timestamp: new Date().toISOString(),
    }),
  );
}

main();
