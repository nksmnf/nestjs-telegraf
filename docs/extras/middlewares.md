# Middlewares

Add existing Telegraf middlewares to the `middlewares` option:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  middlewares: [session()],
});
```

They run for every update, in this order, before any handler.

## Custom middleware

A middleware gets `ctx` and `next`. Whatever follows `await next()` runs after the handler has finished:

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

### With dependencies

If a middleware needs providers, write a class with a `middleware()` method and get its instance in `forRootAsync()`:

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

## Sessions

`session()` from Telegraf keeps data between updates in `ctx.session`, separately for each user in each chat. [Scenes](/extras/scenes) are built on sessions too. Describe what the session holds in your context type:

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
    return `Commands received: ${ctx.session.count}`;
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

::: tip Context type in a separate file
Import it with `import type`. In projects created with Nest CLI 11 or later, a regular import fails with [`TS1272`](/extras/troubleshooting#ts1272).
:::

::: warning Sessions are stored in memory by default
Sessions are lost on restart and aren't shared between processes. In production pass a `store`. [`@telegraf/session`](https://github.com/telegraf/session) has stores for Redis, PostgreSQL, MySQL, MongoDB and SQLite. Install it together with the driver of your database, for example `npm i @telegraf/session redis`:

```typescript
import { Redis } from '@telegraf/session/redis';

const store = Redis({ url: 'redis://localhost:6379' });

TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  middlewares: [session({ store, defaultSession: () => ({ count: 0 }) })],
});
```
:::
