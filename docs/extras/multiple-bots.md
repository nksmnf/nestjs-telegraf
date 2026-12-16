# Multiple bots

Call `forRoot()` or `forRootAsync()` for each bot, with its name in `botName` and the modules with its handlers in `include`:

::: code-group

```typescript [src/app.module.ts] {12,15,21,24}
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TelegrafModule } from 'nestjs-telegraf';
import { CatsModule } from './cats/cats.module.js';
import { DogsModule } from './dogs/dogs.module.js';

@Module({
  imports: [
    ConfigModule.forRoot(),
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      botName: 'cat',
      useFactory: (configService: ConfigService) => ({
        token: configService.getOrThrow<string>('CAT_BOT_TOKEN'),
        include: [CatsModule],
      }),
      inject: [ConfigService],
    }),
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      botName: 'dog',
      useFactory: (configService: ConfigService) => ({
        token: configService.getOrThrow<string>('DOG_BOT_TOKEN'),
        include: [DogsModule],
      }),
      inject: [ConfigService],
    }),
    CatsModule,
    DogsModule,
  ],
})
export class AppModule {}
```

```typescript [src/cats/cats.module.ts]
import { Module } from '@nestjs/common';
import { CatsUpdate } from './cats.update.js';

@Module({
  providers: [CatsUpdate],
})
export class CatsModule {}
```

```typescript [src/cats/cats.update.ts]
import { Start, Update } from 'nestjs-telegraf';

@Update()
export class CatsUpdate {
  @Start()
  start() {
    return 'Meow!';
  }
}
```

:::

::: warning Names must be different
With equal names, or with no names at all, handlers and `@InjectBot()` work only with the last bot. The first one keeps polling but doesn't answer.
:::

## Handlers of each bot

Without `include` the module looks for handlers in the whole application, and every bot starts answering the commands of the others. `include` limits the search to the listed modules and the ones they import.

## Injecting a bot

Pass the name to `@InjectBot()`:

```typescript
@Injectable()
export class CatsService {
  constructor(@InjectBot('cat') private readonly catBot: Telegraf) {}
}
```

A factory provider needs `getBotToken()` instead of the decorator:

```typescript
{
  provide: CatsService,
  useFactory: (catBot: Telegraf) => new CatsService(catBot),
  inject: [getBotToken('cat')],
}
```

## All bots

`@InjectAllBots()` injects a `Map` of all bots, so you can pick one at runtime:

::: code-group

```typescript [src/notifications.service.ts]
import { Injectable } from '@nestjs/common';
import { type AllBotsMap, getBotToken, InjectAllBots } from 'nestjs-telegraf';

@Injectable()
export class NotificationsService {
  constructor(@InjectAllBots() private readonly bots: AllBotsMap) {}

  async send(botName: string, chatId: number, text: string) {
    const bot = this.bots.get(getBotToken(botName));
    await bot?.telegram.sendMessage(chatId, text);
  }
}
```

:::

::: tip Keys of the `Map`
`bots.get('cat')` returns `undefined`: the keys are injection tokens such as `getBotToken('cat')`.
:::

A working project with two bots is in the [sample](https://github.com/nksmnf/nestjs-telegraf/tree/main/sample/01-complete-app) folder.
