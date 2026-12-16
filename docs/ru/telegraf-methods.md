# Методы Telegraf {#telegraf-methods}

У методов Telegraf есть декораторы с теми же именами и аргументами: [`@Hears`](https://telegraf.js.org/classes/Telegraf-1.html#hears), [`@On`](https://telegraf.js.org/classes/Telegraf-1.html#on), [`@Action`](https://telegraf.js.org/classes/Telegraf-1.html#action) и другие. Ставьте их на методы класса с `@Update()`:

::: code-group

```typescript [src/app.update.ts]
import { Ctx, Hears, Help, On, Start, Update } from 'nestjs-telegraf';
import { Context } from 'telegraf';

@Update()
export class AppUpdate {
  @Start()
  async start(@Ctx() ctx: Context) {
    await ctx.reply('Добро пожаловать!');
  }

  @Help()
  async help(@Ctx() ctx: Context) {
    await ctx.reply('Отправьте мне стикер');
  }

  @On('sticker')
  async on(@Ctx() ctx: Context) {
    await ctx.reply('👍');
  }

  @Hears(/^привет$/i)
  async hears(@Ctx() ctx: Context) {
    await ctx.reply('И вам привет');
  }
}
```

:::

Класс добавьте в `providers` любого модуля.

## Доступные декораторы {#available-decorators}

| Декоратор | Что обрабатывает |
| --- | --- |
| `@Start()`, `@Help()`, `@Settings()` | Команды `/start`, `/help` и `/settings` |
| `@Command('name')` | Команду `/name` |
| `@Hears('текст')` | Текст, который совпал со строкой или регулярным выражением |
| `@On('sticker')` | Сообщения и обновления указанного типа |
| `@Action('data')` | Нажатия inline-кнопок |
| `@InlineQuery('запрос')` | [Inline-запросы](https://core.telegram.org/bots/inline) |
| `@Hashtag('новости')`, `@Cashtag('USD')`, `@Mention('username')` | Сообщения с таким хештегом, кештегом или упоминанием |
| `@Url(/github\.com/)`, `@Email(/@gmail\.com$/)`, `@Phone(/^\+7/)` | Сообщения с подходящей ссылкой, почтой или номером телефона |
| `@TextLink('документация')`, `@TextMention('Анна')` | Сообщения, в которых этот текст — ссылка или упоминание пользователя без username |
| `@GameQuery()` | Нажатия кнопки Play в [играх](https://core.telegram.org/bots/games) |
| `@Use()` | Все обновления |

На метод можно поставить несколько декораторов, а в декоратор передать массив:

```typescript
@Help()
@Command(['about', 'info'])
@Hears(/^помощь$/i)
help() {
  return 'Отправьте мне стикер';
}
```

::: tip Срабатывает первый подходящий обработчик
Обработчики проверяются сверху вниз. Команды, объявленные ниже `@On('text')`, никогда не сработают. У классов и модулей [свой порядок](/ru/extras/update-lifecycle#order-of-handlers).
:::

## Ответы {#replies}

Строка, которую вернул метод, уйдёт в чат. Всё, что сложнее обычного текста, отправляйте методами [контекста](https://telegraf.js.org/classes/Context.html):

```typescript
@Hears(/^пинг$/i)
ping() {
  return 'понг';
}

@Command('price')
async price(@Ctx() ctx: Context) {
  await ctx.replyWithHTML('Пицца: <b>500 ₽</b>');
}
```

::: warning Не возвращайте `ctx.reply()`
`return ctx.reply('Привет')` отправит `Привет`, а следом `[object Object]`, потому что модуль отправляет и то, что вернул метод. Пишите `await` вместо `return`.
:::

## Команды {#commands}

Текст после команды лежит в `ctx.payload`:

```typescript
@Command('weather')
weather(@Ctx() ctx: Context & { payload: string }) {
  return `${ctx.payload}: +20 °C, ясно`;
}
```

<div class="chat">

/weather Москва

> Москва: +20 °C, ясно

</div>

В `ctx.args` тот же текст разбит по пробелам, а фраза в кавычках остаётся одним аргументом.

У `/start` в `ctx.payload` приходит параметр [deep link](https://core.telegram.org/bots/features#deep-linking): ссылка `https://t.me/your_bot?start=ref_15` передаст `ref_15`.

## Сообщения {#messages}

`@Hears()` принимает регулярное выражение или строку, с которой текст сообщения должен совпасть целиком, включая регистр. Группы выражения лежат в `ctx.match`:

```typescript
@Hears(/^заказ (\d+)$/i)
order(@Ctx() ctx: Context & { match: RegExpExecArray }) {
  return `Заказ ${ctx.match[1]} уже в пути`;
}
```

`@On()` принимает тип сообщения или [тип обновления](https://core.telegram.org/bots/api#update):

| Тип | Когда срабатывает |
| --- | --- |
| `text`, `photo`, `video`, `voice`, `document`, `sticker`, `location`, `contact` | Пришло сообщение с таким содержимым |
| `message` | Пришло любое сообщение |
| `edited_message` | Сообщение отредактировали |
| `channel_post` | В канале вышел пост |
| `new_chat_members`, `left_chat_member` | Кто-то вошёл в группу или вышел из неё |
| `my_chat_member` | Бота добавили, удалили или заблокировали либо изменились его права |
| `pre_checkout_query`, `successful_payment` | Этапы [оплаты](https://core.telegram.org/bots/payments) |

::: tip Фильтры из `telegraf/filters`
В самом Telegraf строки вроде `'text'` помечены как устаревшие, вместо них предлагаются фильтры. `@On()` с фильтрами работает, но его типы о них пока не знают, поэтому нужно приведение: `@On(message('text') as any)`.
:::

## Inline-кнопки {#inline-buttons}

Кнопки собираются через `Markup` из `telegraf`. Второй аргумент `button.callback()` — это `callback_data`, по нему `@Action()` узнаёт нажатую кнопку:

```typescript
@Command('pizza')
async pizza(@Ctx() ctx: Context) {
  await ctx.reply(
    'Выберите размер пиццы',
    Markup.inlineKeyboard([
      Markup.button.callback('25 см', 'size:25'),
      Markup.button.callback('35 см', 'size:35'),
    ]),
  );
}

@Action(/^size:(\d+)$/)
async size(@Ctx() ctx: Context & { match: RegExpExecArray }) {
  await ctx.answerCbQuery();
  await ctx.editMessageText(`Пицца ${ctx.match[1]} см уже в корзине`);
}
```

<div class="chat">

/pizza

> Выберите размер пиццы
>
> `25 см` `35 см`

</div>

::: tip Отвечайте на каждое нажатие
Без `ctx.answerCbQuery()` на кнопке продолжит крутиться индикатор загрузки.
:::

## Аргументы методов {#method-arguments}

| Декоратор | Значение |
| --- | --- |
| `@Ctx()` | Контекст Telegraf |
| `@Message()`, `@Message('text')` | Сообщение или его поле |
| `@Sender()`, `@Sender('first_name')` | Пользователь, от которого пришло обновление, или его поле |
| `@Next()` | Функция, которая [передаёт обновление](/ru/extras/update-lifecycle#order-of-handlers) следующему обработчику |

`@Message()` и `@Sender()` принимают [pipes](/ru/extras/nest-features#pipes). Недостающие декораторы можно [написать самому](/ru/extras/custom-decorators).

::: tip Когда `@Message()` возвращает `undefined`
Он берёт `ctx.message`, а у нажатий кнопок, `edited_message` и `channel_post` этого поля нет. Их сообщение лежит в `ctx.msg`.
:::
