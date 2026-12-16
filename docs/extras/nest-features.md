# Guards, pipes, interceptors, filters

`@UseGuards()`, `@UseInterceptors()` and `@UseFilters()` work on bot classes and methods as they do on controllers. Instead of `switchToHttp()`, get the Telegraf context from `TelegrafExecutionContext`, and in filters from `TelegrafArgumentsHost`.

## Guards

This guard lets in only the listed users:

::: code-group

```typescript [src/common/admin.guard.ts] {10}
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { TelegrafException, TelegrafExecutionContext } from 'nestjs-telegraf';
import { Context } from 'telegraf';

const ADMIN_IDS = [123456789];

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const ctx = TelegrafExecutionContext.create(context).getContext<Context>();

    if (!ctx.from || !ADMIN_IDS.includes(ctx.from.id)) {
      throw new TelegrafException('This command is for admins only');
    }

    return true;
  }
}
```

```typescript [src/admin.update.ts]
import { UseFilters, UseGuards } from '@nestjs/common';
import { Command, Update } from 'nestjs-telegraf';
import { AdminGuard } from './common/admin.guard.js';
import { BotExceptionFilter } from './common/bot-exception.filter.js';

@Update()
@UseFilters(BotExceptionFilter)
export class AdminUpdate {
  @Command('stats')
  @UseGuards(AdminGuard)
  stats() {
    return 'Orders today: 12';
  }
}
```

:::

If the guard returned `false`, Nest would throw `ForbiddenException`, which the filter from the next section doesn't catch, and the user would get no reply. So the guard throws `TelegrafException` itself.

## Exception filters

`BotExceptionFilter` sends the text of the exception to the chat:

::: code-group

```typescript [src/common/bot-exception.filter.ts]
import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { TelegrafArgumentsHost, TelegrafException } from 'nestjs-telegraf';
import { Context } from 'telegraf';

@Catch(TelegrafException)
export class BotExceptionFilter implements ExceptionFilter {
  async catch(exception: TelegrafException, host: ArgumentsHost) {
    const ctx = TelegrafArgumentsHost.create(host).getContext<Context>();
    await ctx.reply(exception.message);
  }
}
```

:::

<div class="chat">

/stats

> This command is for admins only

</div>

An exception that no filter matches is only logged, and the user gets no reply.

::: warning Make `catch()` async
When a synchronous `catch()` returns nothing, Nest considers the exception unhandled and logs it anyway.
:::

## Interceptors

An interceptor can turn on the "typing…" status before the method runs. Telegram shows it for five seconds at most:

::: code-group

```typescript [src/common/typing.interceptor.ts]
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { TelegrafExecutionContext } from 'nestjs-telegraf';
import { Context } from 'telegraf';

@Injectable()
export class TypingInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler) {
    const ctx = TelegrafExecutionContext.create(context).getContext<Context>();
    await ctx.sendChatAction('typing');

    return next.handle();
  }
}
```

:::

The reply can be changed too: `next.handle().pipe(map(...))`.

## Pipes

A pipe is passed to `@Message()`, `@Sender()` or [your own param decorator](/extras/custom-decorators):

```typescript
@Hears(/^\d+$/)
amount(@Message('text', ParseIntPipe) amount: number) {
  return `With delivery: $${amount + 5}`;
}
```

## Global registration

Global guards, pipes, interceptors and filters run for bot updates as well. A guard that expects an HTTP request fails on them, so in an application with controllers check the context type:

::: code-group

```typescript [src/auth/auth.guard.ts] {7-9}
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { TelegrafContextType } from 'nestjs-telegraf';

@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType<TelegrafContextType>() === 'telegraf') {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    return Boolean(request.headers.authorization);
  }
}
```

:::

::: warning Pipes get `ctx` and `next` too
`@UsePipes()` and global pipes receive every argument of a method, including `@Ctx()` and `@Next()`. `ValidationPipe` skips them, and a pipe of your own has to do the same.
:::

The [update lifecycle](/extras/update-lifecycle) shows the order in which all of this runs.
