# Конфигурация модуля {#async-configuration}

`forRootAsync()` берёт параметры из других провайдеров, например из [`ConfigService`](https://docs.nestjs.com/techniques/configuration). Его `useFactory`, `useClass` и `useExisting` возвращают те же [параметры](/ru/#module-options), которые принимает `forRoot()`.

## `useFactory`

::: code-group

```typescript [src/app.module.ts]
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TelegrafModule } from 'nestjs-telegraf';

@Module({
  imports: [
    ConfigModule.forRoot(),
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        token: configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN'),
      }),
      inject: [ConfigService],
    }),
  ],
})
export class AppModule {}
```

```ini [.env]
TELEGRAM_BOT_TOKEN=123456:ABC-DEF
```

:::

## `useClass`

Параметры можно вынести в класс, который реализует `TelegrafOptionsFactory`:

::: code-group

```typescript [src/telegraf-config.service.ts]
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegrafModuleOptions, TelegrafOptionsFactory } from 'nestjs-telegraf';

@Injectable()
export class TelegrafConfigService implements TelegrafOptionsFactory {
  constructor(private readonly configService: ConfigService) {}

  createTelegrafOptions(): TelegrafModuleOptions {
    return {
      token: this.configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN'),
    };
  }
}
```

```typescript [src/app.module.ts]
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TelegrafModule } from 'nestjs-telegraf';
import { TelegrafConfigService } from './telegraf-config.service.js';

@Module({
  imports: [
    ConfigModule.forRoot(),
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      useClass: TelegrafConfigService,
    }),
  ],
})
export class AppModule {}
```

:::

## `useExisting`

Такой класс можно взять и из другого модуля:

```typescript
TelegrafModule.forRootAsync({
  imports: [TelegrafConfigModule],
  useExisting: TelegrafConfigService,
});
```

::: warning `botName` указывается вне фабрики
Имя бота нужно модулю раньше, чем выполнится фабрика, поэтому `botName` ставится рядом с `useFactory`, `useClass` или `useExisting`. Внутри возвращаемого объекта он ни на что не влияет.
:::
