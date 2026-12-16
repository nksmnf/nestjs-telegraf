# Standalone-приложения {#standalone-applications}

Nest умеет работать без HTTP. [`NestFactory.createApplicationContext()`](https://docs.nestjs.com/standalone-applications) поднимает модули и dependency injection, но не создаёт HTTP-адаптер и не открывает порт.

Боту на [long polling](/ru/getting-updates#long-polling) этого достаточно, потому что он сам ходит в Telegram за обновлениями и не принимает входящих запросов:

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

С `enableShutdownHooks()` Nest остановит бота по `SIGTERM` и `SIGINT`, но не дождётся обработчиков, которые ещё выполняются. После перезапуска Telegram пришлёт их обновления повторно.

Раз HTTP-адаптера нет, не нужен и [Express](https://expressjs.com/). [Nest CLI](https://docs.nestjs.com/cli/overview) ставит его в каждый новый проект, поэтому удалите его:

```bash
npm un @nestjs/platform-express @types/express
```

## Webhooks

Для webhooks HTTP-сервер всё-таки нужен. Либо оставьте `NestFactory.create()` и подключите бота к [Express или Fastify](/ru/getting-updates#webhooks), либо оставайтесь на standalone и используйте [сервер, встроенный в Telegraf](/ru/getting-updates#webhooks-without-express).
