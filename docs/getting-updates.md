# Getting updates

**By default the bot uses long polling**: it asks Telegram for updates, and there is nothing to configure. The alternative is webhooks: Telegram sends updates to your address.

| | Long polling | Webhooks |
| --- | --- | --- |
| Direction of requests | Bot → Telegram | Telegram → bot |
| Public HTTPS address | Not needed | Required |
| Processes per token | One | Any number |
| Slow handler | [Holds up](/extras/update-lifecycle#long-operations) the next updates | Doesn't hold up other chats |

## Long polling

Set the polling options in `launchOptions`:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  launchOptions: {
    dropPendingUpdates: true,
    allowedUpdates: ['message', 'callback_query', 'chat_member'],
  },
});
```

`dropPendingUpdates` throws away everything that piled up while the bot was offline. `allowedUpdates` lists every [update type](https://core.telegram.org/bots/api#update) the bot needs. Without it Telegram sends everything except `chat_member`, `message_reaction` and `message_reaction_count`.

::: warning One token, one process
Only one process can poll with a given token. If you start a second one, one of them exits with `409: Conflict`, and its HTTP server stops too.

Create a separate bot for development. A local copy with the production token takes updates from the production bot and deletes its webhook.
:::

::: warning Updates during startup
Polling starts while Nest is still creating providers, before the handlers are registered. The updates received in between are lost. When startup is slow, for example because of a database connection, [start the bot after `app.listen()`](/extras/troubleshooting#the-bot-doesn-t-start).
:::

## Webhooks

Telegram delivers updates over HTTPS to port 443, 80, 88 or 8443. Set the address in `launchOptions` and receive the requests with `webhookCallback()` in `main.ts`. The code is the same for Express and Fastify.

::: code-group

```typescript [src/app.module.ts] {12-18}
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TelegrafModule } from 'nestjs-telegraf';

@Module({
  imports: [
    ConfigModule.forRoot(),
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        token: configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN'),
        launchOptions: {
          webhook: {
            domain: 'example.com',
            path: '/telegram',
            secretToken: configService.getOrThrow<string>('WEBHOOK_SECRET'),
          },
        },
      }),
      inject: [ConfigService],
    }),
  ],
})
export class AppModule {}
```

```typescript [src/main.ts] {10-15}
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getBotToken } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const bot = app.get<Telegraf>(getBotToken());
  const secretToken = app
    .get(ConfigService)
    .getOrThrow<string>('WEBHOOK_SECRET');

  app.use(bot.webhookCallback('/telegram', { secretToken }));

  await app.listen(3000);
}
bootstrap();
```

:::

`secretToken` proves that a request came from Telegram, which sends it in a header every time. Any string of up to 256 Latin letters, digits, `_` and `-` will do.

::: warning `webhookCallback()` needs `secretToken` too
`launchOptions` only tells Telegram to send it. Without the second argument of `webhookCallback()`, the bot accepts updates from anyone.
:::

Telegram remembers the `allowedUpdates` of a webhook even after you remove the option. To go back to the default, pass an empty array.

### Webhooks without Express

With `launchOptions.webhook` set, Telegraf also starts an HTTP server of its own. Give it a `port`, and it will receive updates and check `secretToken` itself, without `webhookCallback()` and Express. This is how webhooks work in a [standalone application](/extras/standalone-applications):

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  launchOptions: {
    webhook: {
      domain: 'example.com',
      path: '/telegram',
      port: 3000,
      secretToken: 'SECRET_TOKEN',
    },
  },
});
```

::: details How to turn off the second HTTP server
In an application with an HTTP server the one from Telegraf is redundant, but without `port` it still takes a random free port. To get rid of it, set `launchOptions: false` and register the webhook yourself in `main.ts`:

```typescript
app.use(
  await bot.createWebhook({
    domain: 'example.com',
    path: '/telegram',
    secret_token: 'SECRET_TOKEN',
  }),
);
```

`createWebhook()` tells Telegram the address and the secret token and returns a middleware that checks this token.
:::

## Disable updates

With `launchOptions: false` the bot only [sends messages](/extras/bot-injection):

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  launchOptions: false,
});
```

You can split a bot into two applications this way: one talks to users, the other sends notifications with the same token.
