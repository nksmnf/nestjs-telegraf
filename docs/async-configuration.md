# Async configuration

`forRootAsync()` takes the options from other providers, such as [`ConfigService`](https://docs.nestjs.com/techniques/configuration). Its `useFactory`, `useClass` and `useExisting` return the same [options](/#module-options) that `forRoot()` accepts.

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

Return the options from a class that implements `TelegrafOptionsFactory`:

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

Such a class can also come from another module:

```typescript
TelegrafModule.forRootAsync({
  imports: [TelegrafConfigModule],
  useExisting: TelegrafConfigService,
});
```

::: warning Set `botName` outside the factory
The module needs the name of the bot before the factory runs, so put `botName` next to `useFactory`, `useClass` or `useExisting`. Inside the returned object it has no effect.
:::
