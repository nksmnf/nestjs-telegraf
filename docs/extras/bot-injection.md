# Bot injection

A bot can also write to a chat on its own, for example from a cron job. Inject the `Telegraf` instance with `@InjectBot()`:

::: code-group

```typescript [src/notifications/notifications.service.ts] {7,10}
import { Injectable } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';

@Injectable()
export class NotificationsService {
  constructor(@InjectBot() private readonly bot: Telegraf) {}

  async orderDelivered(chatId: number, orderId: number) {
    await this.bot.telegram.sendMessage(chatId, `Order ${orderId} delivered`);
  }
}
```

:::

`bot.telegram` has the methods of the [Bot API](https://core.telegram.org/bots/api) up to version 7.1. Newer ones can be called by name: `(bot.telegram as any).callApi('sendGift', { … })`.

::: tip Where to get `chatId`
A bot can't write to a user first. Save `ctx.chat.id` when the user sends `/start`. If they block the bot later, `sendMessage()` fails with [`403: Forbidden`](/extras/troubleshooting#sending-messages).
:::

## Named bots

In an application with [several bots](/extras/multiple-bots), specify the name:

```typescript
constructor(@InjectBot('cat') private readonly catBot: Telegraf) {}
```

## Outside of constructors

Where `@InjectBot()` can't be used, for example in `main.ts`, get the bot from the Nest container. `getBotToken()` returns its injection token:

```typescript
const bot = app.get<Telegraf>(getBotToken());
const catBot = app.get<Telegraf>(getBotToken('cat'));
```

## Command menu

The commands behind the Menu button can be set at startup:

::: code-group

```typescript [src/commands-menu.service.ts]
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';

@Injectable()
export class CommandsMenuService implements OnApplicationBootstrap {
  constructor(@InjectBot() private readonly bot: Telegraf) {}

  async onApplicationBootstrap() {
    await this.bot.telegram.setMyCommands([
      { command: 'order', description: 'Place an order' },
      { command: 'support', description: 'Contact support' },
    ]);
  }
}
```

:::
