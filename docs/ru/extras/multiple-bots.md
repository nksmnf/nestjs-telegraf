# Несколько ботов {#multiple-bots}

Для каждого бота вызовите `forRoot()` или `forRootAsync()` с именем в `botName` и модулями с его обработчиками в `include`:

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
    return 'Мяу!';
  }
}
```

:::

::: warning Имена должны различаться
При одинаковых именах или совсем без имён обработчики и `@InjectBot()` работают только с последним ботом. Первый продолжит получать обновления, но отвечать не будет.
:::

## Обработчики каждого бота {#handlers-of-each-bot}

Без `include` модуль ищет обработчики во всём приложении, и каждый бот начинает отвечать на чужие команды. `include` ограничивает поиск перечисленными модулями и теми, которые они импортируют.

## Доступ к боту по имени {#injecting-a-bot}

Передайте имя в `@InjectBot()`:

```typescript
@Injectable()
export class CatsService {
  constructor(@InjectBot('cat') private readonly catBot: Telegraf) {}
}
```

В factory-провайдере вместо декоратора нужен `getBotToken()`:

```typescript
{
  provide: CatsService,
  useFactory: (catBot: Telegraf) => new CatsService(catBot),
  inject: [getBotToken('cat')],
}
```

## Все боты сразу {#all-bots}

`@InjectAllBots()` передаёт `Map` со всеми ботами, чтобы выбирать бота во время работы:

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

::: tip Ключи `Map`
`bots.get('cat')` вернёт `undefined`: ключи — это injection tokens, например `getBotToken('cat')`.
:::

Рабочий проект с двумя ботами лежит в папке [sample](https://github.com/nksmnf/nestjs-telegraf/blob/main/sample/01-complete-app/README.ru.md).
