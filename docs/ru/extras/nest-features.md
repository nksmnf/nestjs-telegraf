# Guards, pipes, interceptors, filters

`@UseGuards()`, `@UseInterceptors()` и `@UseFilters()` ставятся на классы и методы бота так же, как на контроллеры. Вместо `switchToHttp()` контекст Telegraf достаётся из `TelegrafExecutionContext`, а в filters — из `TelegrafArgumentsHost`.

## Guards

Этот guard пропускает только пользователей из списка:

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
      throw new TelegrafException('Команда доступна только администраторам');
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
    return 'Заказов сегодня: 12';
  }
}
```

:::

Если бы guard вернул `false`, Nest выбросил бы `ForbiddenException`. Filter из следующего раздела его не ловит, и пользователь остался бы без ответа. Поэтому guard сам выбрасывает `TelegrafException`.

## Exception filters

`BotExceptionFilter` отправляет текст исключения в чат:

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

> Команда доступна только администраторам

</div>

Исключение, для которого не нашлось filter, попадёт только в лог, а пользователь ответа не получит.

::: warning Объявляйте `catch()` как `async`
Если синхронный `catch()` ничего не возвращает, Nest считает исключение необработанным и всё равно пишет его в лог.
:::

## Interceptors

Interceptor может включить статус «печатает…» перед вызовом метода. Telegram показывает его не дольше пяти секунд:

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

Сам ответ тоже можно изменить: `next.handle().pipe(map(...))`.

## Pipes

Pipe передаётся в `@Message()`, `@Sender()` или [собственный param decorator](/ru/extras/custom-decorators):

```typescript
@Hears(/^\d+$/)
amount(@Message('text', ParseIntPipe) amount: number) {
  return `С доставкой: ${amount + 200} ₽`;
}
```

## Глобальная регистрация {#global-registration}

Глобальные guards, pipes, interceptors и filters выполняются и для обновлений бота. Guard, который ждёт HTTP-запрос, на них упадёт, поэтому в приложении с контроллерами проверяйте тип контекста:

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

::: warning Pipes получают и `ctx`, и `next`
`@UsePipes()` и глобальные pipes обрабатывают все аргументы метода, включая `@Ctx()` и `@Next()`. `ValidationPipe` их пропускает, и собственный pipe должен делать так же.
:::

В каком порядке всё это выполняется, видно в [жизненном цикле обновления](/ru/extras/update-lifecycle).
