import { prisma } from './db/prisma.js';
import { runSchedulerTick } from './modules/scheduler/index.js';

const TICK_INTERVAL_MS = 60_000;

async function startWorker() {
  console.log('[worker] CAT scheduler worker starting...');
  await runSchedulerTick();

  const timer = setInterval(() => {
    void runSchedulerTick();
  }, TICK_INTERVAL_MS);

  const shutdown = async (signal: string) => {
    console.log(`[worker] Received ${signal}, shutting down gracefully...`);
    clearInterval(timer);
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startWorker();
