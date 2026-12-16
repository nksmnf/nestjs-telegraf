# Middleware {#middlewares}

Готовые middleware для Telegraf перечислите в `middlewares`:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  middlewares: [session()],
});
```

Они выполняются для каждого обновления до обработчиков, в этом же порядке.

## Custom middleware

Middleware получает `ctx` и `next`. Всё, что стоит после `await next()`, выполнится, когда обработчик закончит работу:

::: code-group

```typescript [src/common/response-time.middleware.ts]
import { Logger } from '@nestjs/common';
import { Context } from 'telegraf';

const logger = new Logger('Telegram');

export async function responseTime(ctx: Context, next: () => Promise<void>) {
  const start = Date.now();
  await next();
  logger.log(`${ctx.updateType}: ${Date.now() - start} ms`);
}
```

:::

### С зависимостями {#with-dependencies}

Если middleware нужны провайдеры, напишите класс с методом `middleware()` и получите его экземпляр в `forRootAsync()`:

::: code-group

```typescript [src/users/user.middleware.ts]
import { Injectable } from '@nestjs/common';
import { Context, MiddlewareObj } from 'telegraf';
import { User, UsersService } from './users.service.js';

export interface UserContext extends Context {
  user?: User;
}

@Injectable()
export class UserMiddleware implements MiddlewareObj<UserContext> {
  constructor(private readonly usersService: UsersService) {}

  middleware() {
    return async (ctx: UserContext, next: () => Promise<void>) => {
      if (ctx.from) {
        ctx.user = await this.usersService.findByTelegramId(ctx.from.id);
      }
      await next();
    };
  }
}
```

```typescript [src/app.module.ts]
import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { UserMiddleware } from './users/user.middleware.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    TelegrafModule.forRootAsync({
      imports: [UsersModule],
      useFactory: (userMiddleware: UserMiddleware) => ({
        token: 'TELEGRAM_BOT_TOKEN',
        middlewares: [userMiddleware],
      }),
      inject: [UserMiddleware],
    }),
  ],
})
export class AppModule {}
```

:::

## Сессии {#sessions}

`session()` из Telegraf хранит данные между обновлениями в `ctx.session`, отдельно для каждого пользователя в каждом чате. На сессиях построены и [сцены](/ru/extras/scenes). Что лежит в сессии, опишите в типе контекста:

::: code-group

```typescript [src/counter.update.ts]
import { Command, Ctx, Update } from 'nestjs-telegraf';
import { Context } from 'telegraf';

interface SessionContext extends Context {
  session: { count: number };
}

@Update()
export class CounterUpdate {
  @Command('count')
  count(@Ctx() ctx: SessionContext) {
    ctx.session.count++;
    return `Получено команд: ${ctx.session.count}`;
  }
}
```

```typescript [src/app.module.ts] {10}
import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { session } from 'telegraf';
import { CounterUpdate } from './counter.update.js';

@Module({
  imports: [
    TelegrafModule.forRoot({
      token: 'TELEGRAM_BOT_TOKEN',
      middlewares: [session({ defaultSession: () => ({ count: 0 }) })],
    }),
  ],
  providers: [CounterUpdate],
})
export class AppModule {}
```

:::

::: tip Тип контекста в отдельном файле
Импортируйте его через `import type`. В проектах, созданных в Nest CLI 11 и новее, обычный импорт вызовет ошибку [`TS1272`](/ru/extras/troubleshooting#ts1272).
:::

::: warning По умолчанию сессии хранятся в памяти
После перезапуска сессии пропадают, а второй процесс их не видит. В продакшене передайте `store`. В [`@telegraf/session`](https://github.com/telegraf/session) есть хранилища для Redis, PostgreSQL, MySQL, MongoDB и SQLite. Ставьте его вместе с драйвером своей базы, например `npm i @telegraf/session redis`:

```typescript
import { Redis } from '@telegraf/session/redis';

const store = Redis({ url: 'redis://localhost:6379' });

TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  middlewares: [session({ store, defaultSession: () => ({ count: 0 }) })],
});
```
:::
