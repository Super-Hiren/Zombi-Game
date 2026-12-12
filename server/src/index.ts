import { server, serverEnv } from './app.config.js';

async function bootstrap(): Promise<void> {
  await server.listen(serverEnv.port, serverEnv.host);
  console.log(
    `[DEADZONE SERVER] Listening on ws://${serverEnv.host}:${serverEnv.port} (${serverEnv.nodeEnv})`,
  );
}

bootstrap().catch((error) => {
  console.error('[DEADZONE SERVER] Fatal startup failure:', error);
  process.exit(1);
});
