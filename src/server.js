const app = require('./app');
const env = require('./config/env');
const prisma = require('./lib/prisma');

async function main() {
  // Fail fast if the database is unreachable or not migrated.
  await prisma.$connect();

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(
      `CreativeHub Africa API listening on http://0.0.0.0:${env.port} (${env.nodeEnv})`
    );
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} received, shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    // Force-exit if connections refuse to close.
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch(async (err) => {
  console.error('Failed to start server:', err);
  await prisma.$disconnect();
  process.exit(1);
});
