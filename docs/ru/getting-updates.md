# Получение обновлений {#getting-updates}

**По умолчанию бот работает через long polling**: запрашивает обновления у Telegram, и настраивать для этого ничего не нужно. Другой способ — webhooks: Telegram сам присылает обновления на ваш адрес.

| | Long polling | Webhooks |
| --- | --- | --- |
| Направление запросов | Бот → Telegram | Telegram → бот |
| Публичный HTTPS-адрес | Не нужен | Обязателен |
| Процессов на токен | Один | Сколько угодно |
| Медленный обработчик | [Задерживает](/ru/extras/update-lifecycle#long-operations) следующие обновления | Не задерживает другие чаты |

## Long polling

Параметры polling передаются в `launchOptions`:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  launchOptions: {
    dropPendingUpdates: true,
    allowedUpdates: ['message', 'callback_query', 'chat_member'],
  },
});
```

`dropPendingUpdates` выбрасывает всё, что накопилось, пока бот был выключен. `allowedUpdates` перечисляет все [типы обновлений](https://core.telegram.org/bots/api#update), которые нужны боту. Без него Telegram присылает всё, кроме `chat_member`, `message_reaction` и `message_reaction_count`.

::: warning Один токен — один процесс
Забирать обновления по одному токену может только один процесс. Если запустить второй, один из них завершится с ошибкой `409: Conflict`, и его HTTP-сервер тоже остановится.

Для разработки заведите отдельного бота. Локальная копия с боевым токеном перехватывает обновления у продакшена и к тому же удаляет его webhook.
:::

::: warning Обновления во время запуска
Polling начинается, пока Nest ещё создаёт провайдеры, то есть до регистрации обработчиков. Обновления, пришедшие в этот промежуток, теряются. При долгом старте, например из-за подключения к базе, [запускайте бота после `app.listen()`](/ru/extras/troubleshooting#the-bot-doesn-t-start).
:::

## Webhooks

Telegram доставляет обновления по HTTPS на порт 443, 80, 88 или 8443. Адрес указывается в `launchOptions`, а запросы принимает `webhookCallback()` в `main.ts`. Код одинаковый для Express и Fastify.

::: code-group

```typescript [src/app.module.ts] {12-18}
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
        launchOptions: {
          webhook: {
            domain: 'example.com',
            path: '/telegram',
            secretToken: configService.getOrThrow<string>('WEBHOOK_SECRET'),
          },
        },
      }),
      inject: [ConfigService],
    }),
  ],
})
export class AppModule {}
```

```typescript [src/main.ts] {10-15}
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getBotToken } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const bot = app.get<Telegraf>(getBotToken());
  const secretToken = app
    .get(ConfigService)
    .getOrThrow<string>('WEBHOOK_SECRET');

  app.use(bot.webhookCallback('/telegram', { secretToken }));

  await app.listen(3000);
}
bootstrap();
```

:::

`secretToken` подтверждает, что запрос пришёл от Telegram: тот каждый раз присылает его в заголовке. Подойдёт любая строка до 256 символов из латинских букв, цифр, `_` и `-`.

::: warning `secretToken` нужен и в `webhookCallback()`
`launchOptions` только сообщает его Telegram. Без второго аргумента `webhookCallback()` бот будет принимать обновления от кого угодно.
:::

Telegram помнит `allowedUpdates` для webhook, даже если убрать этот параметр. Чтобы вернуть значение по умолчанию, передайте пустой массив.

### Webhooks без Express {#webhooks-without-express}

Если задан `launchOptions.webhook`, Telegraf запускает ещё и собственный HTTP-сервер. Задайте ему `port`, и он сам будет принимать обновления и проверять `secretToken`, без `webhookCallback()` и Express. Так webhooks работают в [standalone-приложении](/ru/extras/standalone-applications):

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  launchOptions: {
    webhook: {
      domain: 'example.com',
      path: '/telegram',
      port: 3000,
      secretToken: 'SECRET_TOKEN',
    },
  },
});
```

::: details Как отключить второй HTTP-сервер
В приложении с HTTP-сервером сервер Telegraf лишний, но без `port` он всё равно займёт случайный свободный порт. Чтобы он не запускался, задайте `launchOptions: false` и зарегистрируйте webhook сами в `main.ts`:

```typescript
app.use(
  await bot.createWebhook({
    domain: 'example.com',
    path: '/telegram',
    secret_token: 'SECRET_TOKEN',
  }),
);
```

`createWebhook()` сообщает Telegram адрес и секретный токен и возвращает middleware, который этот токен проверяет.
:::

## Отключение обновлений {#disable-updates}

С `launchOptions: false` бот только [отправляет сообщения](/ru/extras/bot-injection):

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  launchOptions: false,
});
```

Так бота можно разделить на два приложения: одно отвечает пользователям, другое с тем же токеном рассылает уведомления.
