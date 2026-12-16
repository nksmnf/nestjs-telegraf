# Installation

With `nestjs-telegraf` you write Telegram bots the way you write [NestJS](https://nestjs.com) controllers: decorated methods instead of `bot.command()` and `bot.on()`, with dependency injection, guards, pipes, interceptors and exception filters. The bot itself runs on [Telegraf](https://telegraf.js.org) 4.

## Prerequisites

- Node.js 24 (recommended), 22.12+ or 20.19+
- NestJS 10, 11 or 12
- a bot token, which [@BotFather](https://t.me/BotFather) gives you in reply to `/newbot`

::: warning Node.js 26
Telegraf 4.16.3 [hangs when uploading files](/extras/troubleshooting#file-upload-never-completes) on Node.js 26. Use Node.js 22 or 24 if your bot sends files.
:::

## Install the packages

::: code-group

```bash [npm]
npm i nestjs-telegraf telegraf
```

```bash [yarn]
yarn add nestjs-telegraf telegraf
```

```bash [pnpm]
pnpm add nestjs-telegraf telegraf
```

:::

## Import the module

Import `TelegrafModule` into the root module:

::: code-group

```typescript [src/app.module.ts] {7-9,11}
import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { AppUpdate } from './app.update.js';

@Module({
  imports: [
    TelegrafModule.forRoot({
      token: 'TELEGRAM_BOT_TOKEN',
    }),
  ],
  providers: [AppUpdate],
})
export class AppModule {}
```

:::

The `.js` extension in imports is for ESM projects, which Nest CLI 12 creates by default. In CommonJS you can leave it out.

::: tip Bot token
Replace `TELEGRAM_BOT_TOKEN` with your token. In a real project, [read it from `ConfigService`](/async-configuration).
:::

## Create a handler

Handlers are methods of a class with `@Update()`:

::: code-group

```typescript [src/app.update.ts]
import { Message, On, Sender, Start, Update } from 'nestjs-telegraf';

@Update()
export class AppUpdate {
  @Start()
  start(@Sender('first_name') name: string) {
    return `Hi, ${name}! Send me any text.`;
  }

  @On('text')
  echo(@Message('text') text: string) {
    return `You said: ${text}`;
  }
}
```

:::

The module sends the returned string to the chat.

## Run the bot

```bash
npm run start:dev
```

Write to the bot:

<div class="chat">

/start

> Hi, Ann! Send me any text.

How are you?

> You said: How are you?

</div>

You don't need a public address for this: the bot fetches updates through [long polling](/getting-updates).

A bigger project with two bots, buttons, scenes and a guard is in [sample/01-complete-app](https://github.com/nksmnf/nestjs-telegraf/tree/main/sample/01-complete-app).

## Module options

| Option | Type | Description |
| --- | --- | --- |
| `token` | `string` | Bot token, the only required option |
| `options` | [`Telegraf.Options`](https://telegraf.js.org/interfaces/Telegraf.Options.html) | Options of the `Telegraf` constructor |
| `launchOptions` | [`Telegraf.LaunchOptions`](https://telegraf.js.org/interfaces/Telegraf.LaunchOptions.html) or `false` | How the bot [receives updates](/getting-updates) |
| `middlewares` | `Middleware[]` | [Middlewares](/extras/middlewares) that run before the handlers |
| `botName` | `string` | Name of the bot, if there are [several](/extras/multiple-bots) |
| `include` | `Function[]` | Modules to search for handlers, all by default |
