# Standalone applications

Nest can work without HTTP. [`NestFactory.createApplicationContext()`](https://docs.nestjs.com/standalone-applications) brings up the modules and dependency injection, but creates no HTTP adapter and opens no port.

For a bot on [long polling](/getting-updates#long-polling) that is enough, because it goes to Telegram for updates and has no incoming requests:

::: code-group

```typescript [src/main.ts]
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();
}
bootstrap();
```

:::

With `enableShutdownHooks()` Nest stops the bot on `SIGTERM` and `SIGINT`, but doesn't wait for the handlers that are still running. Telegram sends their updates again after the restart.

Without an HTTP adapter you don't need [Express](https://expressjs.com/) either. [Nest CLI](https://docs.nestjs.com/cli/overview) adds it to every new project, so remove it:

```bash
npm un @nestjs/platform-express @types/express
```

## Webhooks

Webhooks do need an HTTP server. Either keep `NestFactory.create()` and connect the bot to [Express or Fastify](/getting-updates#webhooks), or stay standalone and use [the server built into Telegraf](/getting-updates#webhooks-without-express).
