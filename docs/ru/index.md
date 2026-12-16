# Установка {#installation}

С `nestjs-telegraf` Telegram-боты пишутся так же, как контроллеры [NestJS](https://nestjs.com): методы с декораторами вместо `bot.command()` и `bot.on()`, dependency injection, guards, pipes, interceptors и exception filters. Сам бот работает на [Telegraf](https://telegraf.js.org) 4.

## Prerequisites

- Node.js 24 (рекомендуется), 22.12+ или 20.19+
- NestJS 10, 11 или 12
- токен бота, его выдаёт [@BotFather](https://t.me/BotFather) по команде `/newbot`

::: warning Node.js 26
На Node.js 26 Telegraf 4.16.3 [зависает при отправке файлов](/ru/extras/troubleshooting#file-upload-never-completes). Если бот отправляет файлы, используйте Node.js 22 или 24.
:::

## Установка пакетов {#install-the-packages}

::: code-group

```bash [npm]
npm i nestjs-telegraf telegraf
```

```bash [yarn]
yarn add nestjs-telegraf telegraf
```

```bash [pnpm]
pnpm add nestjs-telegraf telegraf
```

:::

## Подключение модуля {#import-the-module}

Импортируйте `TelegrafModule` в корневой модуль:

::: code-group

```typescript [src/app.module.ts] {7-9,11}
import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { AppUpdate } from './app.update.js';

@Module({
  imports: [
    TelegrafModule.forRoot({
      token: 'TELEGRAM_BOT_TOKEN',
    }),
  ],
  providers: [AppUpdate],
})
export class AppModule {}
```

:::

Расширение `.js` в импортах нужно ESM-проектам, которые Nest CLI 12 создаёт по умолчанию. В CommonJS его можно не писать.

::: tip Токен бота
Вместо `TELEGRAM_BOT_TOKEN` подставьте свой токен. В настоящем проекте [читайте его из `ConfigService`](/ru/async-configuration).
:::

## Первый обработчик {#create-a-handler}

Обработчики — это методы класса с `@Update()`:

::: code-group

```typescript [src/app.update.ts]
import { Message, On, Sender, Start, Update } from 'nestjs-telegraf';

@Update()
export class AppUpdate {
  @Start()
  start(@Sender('first_name') name: string) {
    return `Привет, ${name}! Напишите мне что-нибудь.`;
  }

  @On('text')
  echo(@Message('text') text: string) {
    return `Вы написали: ${text}`;
  }
}
```

:::

Строку, которую вернул метод, модуль отправит в чат.

## Запуск {#run-the-bot}

```bash
npm run start:dev
```

Напишите боту:

<div class="chat">

/start

> Привет, Анна! Напишите мне что-нибудь.

Как дела?

> Вы написали: Как дела?

</div>

Публичный адрес для этого не нужен: бот забирает обновления через [long polling](/ru/getting-updates).

Проект побольше, с двумя ботами, кнопками, сценами и guard, лежит в [sample/01-complete-app](https://github.com/nksmnf/nestjs-telegraf/blob/main/sample/01-complete-app/README.ru.md).

## Параметры модуля {#module-options}

| Параметр | Тип | Описание |
| --- | --- | --- |
| `token` | `string` | Токен бота, единственный обязательный параметр |
| `options` | [`Telegraf.Options`](https://telegraf.js.org/interfaces/Telegraf.Options.html) | Параметры конструктора `Telegraf` |
| `launchOptions` | [`Telegraf.LaunchOptions`](https://telegraf.js.org/interfaces/Telegraf.LaunchOptions.html) или `false` | Как бот [получает обновления](/ru/getting-updates) |
| `middlewares` | `Middleware[]` | [Middleware](/ru/extras/middlewares), которые выполняются до обработчиков |
| `botName` | `string` | Имя бота, если их [несколько](/ru/extras/multiple-bots) |
| `include` | `Function[]` | В каких модулях искать обработчики, по умолчанию во всех |
