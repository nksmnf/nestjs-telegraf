# Доступ к боту {#bot-injection}

Бот может написать в чат и сам, например из cron-задачи. Для этого получите экземпляр `Telegraf` через `@InjectBot()`:

::: code-group

```typescript [src/notifications/notifications.service.ts] {7,10}
import { Injectable } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';

@Injectable()
export class NotificationsService {
  constructor(@InjectBot() private readonly bot: Telegraf) {}

  async orderDelivered(chatId: number, orderId: number) {
    await this.bot.telegram.sendMessage(chatId, `Заказ ${orderId} доставлен`);
  }
}
```

:::

В `bot.telegram` есть методы [Bot API](https://core.telegram.org/bots/api) до версии 7.1 включительно. Более новые вызываются по имени: `(bot.telegram as any).callApi('sendGift', { … })`.

::: tip Откуда взять `chatId`
Первым написать пользователю бот не может. Сохраните `ctx.chat.id`, когда придёт `/start`. Если потом пользователь заблокирует бота, `sendMessage()` завершится ошибкой [`403: Forbidden`](/ru/extras/troubleshooting#sending-messages).
:::

## Доступ по имени {#named-bots}

В приложении с [несколькими ботами](/ru/extras/multiple-bots) укажите имя:

```typescript
constructor(@InjectBot('cat') private readonly catBot: Telegraf) {}
```

## Вне конструктора {#outside-of-constructors}

Там, где `@InjectBot()` не поставить, например в `main.ts`, получите бота из контейнера Nest. `getBotToken()` возвращает его injection token:

```typescript
const bot = app.get<Telegraf>(getBotToken());
const catBot = app.get<Telegraf>(getBotToken('cat'));
```

## Меню команд {#command-menu}

Команды для кнопки «Меню» можно задать при старте приложения:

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
      { command: 'order', description: 'Оформить заказ' },
      { command: 'support', description: 'Написать в поддержку' },
    ]);
  }
}
```

:::
