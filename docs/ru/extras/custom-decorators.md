# Custom decorators

`createParamDecorator()` и `applyDecorators()` работают в боте так же, как в любом приложении на Nest.

## Param decorators

Контекст берётся из `TelegrafExecutionContext`. Декоратор `@Match()` из этого примера возвращает группу регулярного выражения, которое сработало в `@Hears()` или `@Action()`:

::: code-group

```typescript [src/common/match.decorator.ts]
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TelegrafExecutionContext } from 'nestjs-telegraf';

export const Match = createParamDecorator(
  (group: number, context: ExecutionContext): string =>
    TelegrafExecutionContext.create(context).getContext().match[group],
);
```

```typescript [src/orders.update.ts]
import { ParseIntPipe } from '@nestjs/common';
import { Hears, Update } from 'nestjs-telegraf';
import { Match } from './common/match.decorator.js';

@Update()
export class OrdersUpdate {
  @Hears(/^заказ (\d+)$/i)
  order(@Match(1, ParseIntPipe) orderId: number) {
    return `Заказ ${orderId} уже в пути`;
  }
}
```

:::

## Listener decorators

Для метода [`reaction`](https://telegraf.js.org/classes/Telegraf-1.html#reaction) в `nestjs-telegraf` декоратора нет. Создайте его через `createListenerDecorator()`:

::: code-group

```typescript [src/common/reaction.decorator.ts]
import { createListenerDecorator } from 'nestjs-telegraf';
import type { TelegramEmoji } from 'telegraf/types';

export const Reaction = (...emoji: TelegramEmoji[]): MethodDecorator =>
  createListenerDecorator('reaction')(emoji);
```

```typescript [src/feedback.update.ts]
import { Update } from 'nestjs-telegraf';
import { Reaction } from './common/reaction.decorator.js';

@Update()
export class FeedbackUpdate {
  @Reaction('👍')
  like() {
    return 'Рады, что вам понравилось!';
  }
}
```

:::

Типы указаны явно, потому что в проектах Nest CLI включён `declaration`. Без них компилятор выдаёт `TS2883`, а в TypeScript 5 — `TS2742`.

::: tip По умолчанию реакции не приходят
Добавьте `message_reaction` в [`allowedUpdates`](/ru/getting-updates#long-polling) вместе с остальными нужными типами, потому что этот список заменяет набор по умолчанию. В группе бот ещё должен быть администратором.
:::

## Композиция {#composition}

Декораторы, которые всегда идут вместе, можно объединить через `applyDecorators()`:

::: code-group

```typescript [src/common/admin-command.decorator.ts]
import { applyDecorators, UseFilters, UseGuards } from '@nestjs/common';
import { Command } from 'nestjs-telegraf';
import { AdminGuard } from './admin.guard.js';
import { BotExceptionFilter } from './bot-exception.filter.js';

export const AdminCommand = (name: string) =>
  applyDecorators(
    Command(name),
    UseGuards(AdminGuard),
    UseFilters(BotExceptionFilter),
  );
```

:::

`AdminGuard` и `BotExceptionFilter` взяты со страницы «[Guards, pipes, interceptors, filters](/ru/extras/nest-features)». Теперь хватит одного `@AdminCommand('stats')`.
