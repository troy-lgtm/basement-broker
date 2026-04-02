export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { initDb } = await import('@/lib/db/schema');
    const { startScheduler } = await import('@/lib/cron/scheduler');

    console.log('[init] Initializing database...');
    initDb();
    console.log('[init] Database ready');

    console.log('[init] Starting agent scheduler...');
    startScheduler();
    console.log('[init] Agents scheduled');

    // Start IMAP email listener if configured
    const { getSetting } = await import('@/lib/db/settings');
    if (getSetting('email_agent_enabled') === 'true') {
      const { startEmailListener } = await import('@/lib/email/listener');
      startEmailListener().catch((err) => {
        console.error('[init] Email listener failed to start:', err);
      });
      console.log('[init] Email listener started');
    } else {
      console.log('[init] Email listener disabled (set email_agent_enabled=true to enable)');
    }

    // Graceful shutdown
    const shutdown = async () => {
      console.log('[init] Shutting down gracefully...');
      const { stopScheduler } = await import('@/lib/cron/scheduler');
      stopScheduler();

      try {
        const { stopEmailListener } = await import('@/lib/email/listener');
        await stopEmailListener();
      } catch {
        // Listener may not be running
      }

      console.log('[init] Shutdown complete');
      process.exit(0);
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  }
}
