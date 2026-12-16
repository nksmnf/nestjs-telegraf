# Частые ошибки {#troubleshooting}

Если вашей ошибки здесь нет, спросите в [чате в Telegram](https://t.me/nestjs_telegraf) или создайте [issue](https://github.com/nksmnf/nestjs-telegraf/issues).

## Бот не запускается {#the-bot-doesn-t-start}

Ошибка запуска завершает весь процесс, вместе с HTTP-сервером. Если приложение должно работать и без бота, задайте `launchOptions: false` и запустите бота сами в `main.ts`, после `app.listen()`:

```typescript
const logger = new Logger('Bot');
const bot = app.get<Telegraf>(getBotToken());

bot.launch().catch((error) => logger.error(error));
```

Параметры, которые были в `launchOptions`, передайте в `bot.launch()`: без них бот перейдёт на long polling и удалит webhook.

### `401: Unauthorized` или `404: Not Found` {#_401-unauthorized-or-404-not-found}

Telegram не принял токен. При `401` он неверный или отозван, при `404` это вообще не токен: например, в значении остались кавычки.

С пустым токеном Telegraf сам выбросит `401: Bot Token is required`. Тогда проверьте, что `.env` загружается, а в имени переменной нет опечатки.

### `409: Conflict: terminated by other getUpdates request`

С этим токеном уже работает другой процесс, например локальная копия или прошлая версия, которая ещё не остановилась. Оставьте один из них или перейдите на [webhooks](/ru/getting-updates#webhooks).

### `TS1272`

`A type referenced in a decorated signature must be imported with 'import type'`. С версии 11 Nest CLI включает в новых проектах `isolatedModules`, поэтому интерфейсы в сигнатурах методов с декораторами нужно импортировать как типы:

```typescript
import type { SessionContext } from './session-context.js';
```

### `ETIMEDOUT` или `ECONNREFUSED` {#etimedout-or-econnrefused}

Сервер не может подключиться к `api.telegram.org`. Если доступ закрыт, используйте прокси через [`https-proxy-agent`](https://www.npmjs.com/package/https-proxy-agent) или [`socks-proxy-agent`](https://www.npmjs.com/package/socks-proxy-agent):

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  options: {
    telegram: {
      agent: new HttpsProxyAgent('http://user:password@proxy.example.com:3128'),
    },
  },
});
```

### `Nest can't resolve dependencies`: `DEFAULT_BOT_NAME`

`@InjectBot()` ищет бота без имени, а такого нет. Добавьте имя: `@InjectBot('cat')`.

## Обработчик не срабатывает {#a-handler-doesn-t-respond}

Сначала выясните, приходит ли обновление вообще. `Telegraf.log()` выводит в консоль каждое:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  middlewares: [Telegraf.log()],
});
```

Если обновление не приходит, проверьте параметр [`allowedUpdates`](/ru/getting-updates#long-polling): по умолчанию Telegram не присылает `chat_member` и `message_reaction`. В группе причиной может быть [privacy mode](https://core.telegram.org/bots/features#privacy-mode), при котором бот видит только команды и ответы на свои сообщения. Отключите его в @BotFather и добавьте бота в группу заново или сделайте бота администратором.

Если приходит, но метод не выполняется, проверьте, что:

- у класса есть `@Update()`, он указан в `providers`, а его модуль — в `include`, если этот параметр задан;
- все middleware вызывают `next()`;
- раньше не объявлен [другой подходящий обработчик](/ru/extras/update-lifecycle#order-of-handlers), например `@On('text')`.

Обновления, которые пришли [во время запуска приложения](/ru/getting-updates#long-polling), тоже теряются.

### Обновления не приходят на webhook {#updates-don-t-reach-the-webhook}

Откройте `https://api.telegram.org/bot<TOKEN>/getWebhookInfo`. Там видно, какой адрес знает Telegram (`url`) и почему не удалась последняя доставка (`last_error_message`).

### Бот отвечает пользователям по очереди {#the-bot-responds-to-users-one-at-a-time}

Какой-то обработчик работает слишком долго и задерживает остальные. Из-за него же появляется `Promise timed out after 90000 milliseconds`. Вынесите медленную часть [в фон](/ru/extras/update-lifecycle#long-operations).

## Ошибки в обработчиках {#errors-in-handlers}

Ищите исключение в логе Nest. Чтобы пользователь получил ответ, добавьте [exception filter](/ru/extras/nest-features#exception-filters).

### `Cannot read properties of undefined (reading 'enter')`

Нет `ctx.scene`, потому что в `middlewares` не добавлен `session()`. Без него [сцены](/ru/extras/scenes) не работают.

### `Can't find scene`

Модуль не нашёл сцену с таким id. Проверьте id, `providers` и `include`.

### Бот отправляет `[object Object]` или `true` {#the-bot-sends-object-object-or-true}

Обработчик или exception filter возвращает результат метода контекста: `ctx.reply()` даёт `[object Object]`, `ctx.answerCbQuery()` — `true`. Пишите `await` вместо `return`.

### `"sendMessage" isn't available for "inline_query"`

Возвращённое значение отправляется в чат, а у inline-запроса чата нет. Пишите `await ctx.answerInlineQuery()` без `return`.

### Вместо провайдеров приходит `undefined` {#injected-providers-are-undefined}

У класса или одной из его зависимостей [request scope](https://docs.nestjs.com/fundamentals/injection-scopes). Обработчики регистрируются один раз, при старте, поэтому request-scoped провайдеры им недоступны.

### `You provided 'undefined' where a stream was expected`

Один из interceptors не возвращает `next.handle()`.

## Отправка сообщений {#sending-messages}

Когда Telegram отклоняет запрос, Telegraf выбрасывает `TelegramError` с кодом в `error.code`.

### `403: Forbidden: bot was blocked by the user`

Для рассылок это обычное дело. Поймайте ошибку и больше не пишите этому пользователю:

```typescript
try {
  await this.bot.telegram.sendMessage(chatId, text);
} catch (error) {
  if (error instanceof TelegramError && error.code === 403) {
    await this.usersService.unsubscribe(chatId);
  } else {
    throw error;
  }
}
```

### `429: Too Many Requests`

Бот отправляет сообщения слишком часто. [Лимиты](https://core.telegram.org/bots/faq#my-bot-is-hitting-limits-how-do-i-avoid-this) такие: одно сообщение в секунду в чат, 20 в минуту в группу и около 30 в секунду всего. Рассылки отправляйте через [очередь](https://docs.nestjs.com/techniques/queues) с ограничением скорости.

### Отправка файла не завершается {#file-upload-never-completes}

На Node.js 26 Telegraf 4.16.3 зависает, когда отправляет файл с диска, из памяти или по `{ url }`. Используйте Node.js 24 либо передавайте `file_id` или URL обычной строкой.
