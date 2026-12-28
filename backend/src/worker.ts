import { runSchedulerTick } from './modules/scheduler/index.js';

const TICK_INTERVAL_MS = 60_000;

async function startWorker() {
  console.log('[worker] CAT scheduler worker starting...');
  await runSchedulerTick();

  const timer = setInterval(() => {
    void runSchedulerTick();
  }, TICK_INTERVAL_MS);

  const shutdown = () => {
    console.log('[worker] Shutting down...');
    clearInterval(timer);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startWorker();
