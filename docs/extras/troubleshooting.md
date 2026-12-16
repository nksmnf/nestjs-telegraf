# Troubleshooting

If your error isn't here, ask in the [Telegram chat](https://t.me/nestjs_telegraf) or open an [issue](https://github.com/nksmnf/nestjs-telegraf/issues).

## The bot doesn't start

A launch error brings down the whole process, HTTP server included. If the application has to work even without the bot, set `launchOptions: false` and start the bot yourself in `main.ts`, after `app.listen()`:

```typescript
const logger = new Logger('Bot');
const bot = app.get<Telegraf>(getBotToken());

bot.launch().catch((error) => logger.error(error));
```

Pass the options you had in `launchOptions` to `bot.launch()`: without them it switches to long polling and deletes the webhook.

### `401: Unauthorized` or `404: Not Found`

Telegram didn't accept the token. With `401` it is wrong or revoked, with `404` it isn't a token at all: for example, the value still has quotes around it.

With an empty token Telegraf itself throws `401: Bot Token is required`. Then check that `.env` is loaded and that there is no typo in the name of the variable.

### `409: Conflict: terminated by other getUpdates request`

Another process is already polling with this token, for example a local copy or the previous version that hasn't stopped yet. Keep only one of them or switch to [webhooks](/getting-updates#webhooks).

### `TS1272`

`A type referenced in a decorated signature must be imported with 'import type'`. Since version 11 Nest CLI turns on `isolatedModules` in new projects, so interfaces used in decorated methods have to be imported as types:

```typescript
import type { SessionContext } from './session-context.js';
```

### `ETIMEDOUT` or `ECONNREFUSED`

The server can't reach `api.telegram.org`. If access to it is blocked, use a proxy through [`https-proxy-agent`](https://www.npmjs.com/package/https-proxy-agent) or [`socks-proxy-agent`](https://www.npmjs.com/package/socks-proxy-agent):

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  options: {
    telegram: {
      agent: new HttpsProxyAgent('http://user:password@proxy.example.com:3128'),
    },
  },
});
```

### `Nest can't resolve dependencies`: `DEFAULT_BOT_NAME`

`@InjectBot()` is looking for a bot without a name, and there isn't one. Add the name: `@InjectBot('cat')`.

## A handler doesn't respond

First find out whether the update arrives at all. `Telegraf.log()` prints every update to the console:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  middlewares: [Telegraf.log()],
});
```

If it doesn't arrive, check the [`allowedUpdates`](/getting-updates#long-polling) option: by default Telegram doesn't send `chat_member` and `message_reaction`. In a group the reason may be [privacy mode](https://core.telegram.org/bots/features#privacy-mode), which leaves the bot only commands and replies to its messages. Turn it off in @BotFather and add the bot to the group again, or make the bot an administrator.

If the update arrives but the method doesn't run, check that:

- the class has `@Update()` and is in `providers`, and its module is in `include` if the bot has this option;
- every middleware calls `next()`;
- no [handler declared earlier](/extras/update-lifecycle#order-of-handlers) takes the update.

Updates that arrive [while the application is starting](/getting-updates#long-polling) are lost as well.

### Updates don't reach the webhook

Open `https://api.telegram.org/bot<TOKEN>/getWebhookInfo`. It shows the address known to Telegram (`url`) and the reason for the last failure (`last_error_message`).

### The bot responds to users one at a time

One of the handlers takes too long and holds up the rest. It also causes `Promise timed out after 90000 milliseconds`. Move the slow part [to the background](/extras/update-lifecycle#long-operations).

## Errors in handlers

Look for the exception in the Nest log. To answer the user, add an [exception filter](/extras/nest-features#exception-filters).

### `Cannot read properties of undefined (reading 'enter')`

There is no `ctx.scene`, because `session()` is missing from `middlewares`. [Scenes](/extras/scenes) don't work without it.

### `Can't find scene`

The module hasn't found a scene with this id. Check the id, `providers` and `include`.

### The bot sends `[object Object]` or `true`

A handler or an exception filter returns the result of a context method: `ctx.reply()` gives `[object Object]`, `ctx.answerCbQuery()` gives `true`. Write `await` instead of `return`.

### `"sendMessage" isn't available for "inline_query"`

The returned value is sent to the chat, and an inline query has no chat. Write `await ctx.answerInlineQuery()` without `return`.

### Injected providers are `undefined`

The class or one of its dependencies is [request-scoped](https://docs.nestjs.com/fundamentals/injection-scopes). Handlers are registered once, at startup, so request-scoped providers are not available to them.

### `You provided 'undefined' where a stream was expected`

One of the interceptors doesn't return `next.handle()`.

## Sending messages

When Telegram rejects a request, Telegraf throws `TelegramError` with the code in `error.code`.

### `403: Forbidden: bot was blocked by the user`

This is normal when you broadcast to many users. Catch the error and stop writing to this user:

```typescript
try {
  await this.bot.telegram.sendMessage(chatId, text);
} catch (error) {
  if (error instanceof TelegramError && error.code === 403) {
    await this.usersService.unsubscribe(chatId);
  } else {
    throw error;
  }
}
```

### `429: Too Many Requests`

The bot sends messages too fast. The [limits](https://core.telegram.org/bots/faq#my-bot-is-hitting-limits-how-do-i-avoid-this) are one message per second to a chat, 20 per minute to a group and about 30 per second in total. Send broadcasts through a [queue](https://docs.nestjs.com/techniques/queues) with a rate limit.

### File upload never completes

On Node.js 26 Telegraf 4.16.3 hangs while sending a file from disk, from memory or by `{ url }`. Use Node.js 24, or pass a `file_id` or a URL as a plain string.
