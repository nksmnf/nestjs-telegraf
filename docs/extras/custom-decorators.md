# Custom decorators

`createParamDecorator()` and `applyDecorators()` work in a bot as in any Nest application.

## Param decorators

The context comes from `TelegrafExecutionContext`. The `@Match()` decorator below returns a group of the regular expression that matched in `@Hears()` or `@Action()`:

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
  @Hears(/^order (\d+)$/i)
  order(@Match(1, ParseIntPipe) orderId: number) {
    return `Order ${orderId} is on its way`;
  }
}
```

:::

## Listener decorators

`nestjs-telegraf` has no decorator for the [`reaction`](https://telegraf.js.org/classes/Telegraf-1.html#reaction) method. Create one with `createListenerDecorator()`:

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
    return 'Glad you liked it!';
  }
}
```

:::

The types are written out because Nest CLI projects have `declaration` turned on. Without them the compiler reports `TS2883`, or `TS2742` in TypeScript 5.

::: tip Reactions are off by default
Add `message_reaction` to [`allowedUpdates`](/getting-updates#long-polling) along with the other types the bot needs, because this list replaces the default one. In a group the bot also has to be an administrator.
:::

## Composition

Decorators that always go together can be merged with `applyDecorators()`:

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

`AdminGuard` and `BotExceptionFilter` are taken from [Guards, pipes, interceptors, filters](/extras/nest-features). Now `@AdminCommand('stats')` is enough.
