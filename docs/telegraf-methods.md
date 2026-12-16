# Telegraf methods

Telegraf methods have decorators with the same names and arguments: [`@Hears`](https://telegraf.js.org/classes/Telegraf-1.html#hears), [`@On`](https://telegraf.js.org/classes/Telegraf-1.html#on), [`@Action`](https://telegraf.js.org/classes/Telegraf-1.html#action) and others. Put them on methods of a class with `@Update()`:

::: code-group

```typescript [src/app.update.ts]
import { Ctx, Hears, Help, On, Start, Update } from 'nestjs-telegraf';
import { Context } from 'telegraf';

@Update()
export class AppUpdate {
  @Start()
  async start(@Ctx() ctx: Context) {
    await ctx.reply('Welcome');
  }

  @Help()
  async help(@Ctx() ctx: Context) {
    await ctx.reply('Send me a sticker');
  }

  @On('sticker')
  async on(@Ctx() ctx: Context) {
    await ctx.reply('👍');
  }

  @Hears(/^hi$/i)
  async hears(@Ctx() ctx: Context) {
    await ctx.reply('Hey there');
  }
}
```

:::

Add the class to `providers` of any module.

## Available decorators

| Decorator | Handles |
| --- | --- |
| `@Start()`, `@Help()`, `@Settings()` | Commands `/start`, `/help` and `/settings` |
| `@Command('name')` | Command `/name` |
| `@Hears('text')` | Text that matches a string or a regular expression |
| `@On('sticker')` | Messages and updates of the given type |
| `@Action('data')` | Inline button presses |
| `@InlineQuery('query')` | [Inline queries](https://core.telegram.org/bots/inline) |
| `@Hashtag('news')`, `@Cashtag('USD')`, `@Mention('username')` | Messages with this hashtag, cashtag or mention |
| `@Url(/github\.com/)`, `@Email(/@gmail\.com$/)`, `@Phone(/^\+1/)` | Messages with a matching link, email or phone number |
| `@TextLink('docs')`, `@TextMention('Ann')` | Messages where this text is a link or a mention of a user without a username |
| `@GameQuery()` | The Play button in [games](https://core.telegram.org/bots/games) |
| `@Use()` | All updates |

A method can have several decorators, and a decorator can take an array:

```typescript
@Help()
@Command(['about', 'info'])
@Hears(/^help$/i)
help() {
  return 'Send me a sticker';
}
```

::: tip The first matching handler wins
Handlers are checked from top to bottom. Commands declared below `@On('text')` never run. Classes and modules have [their own order](/extras/update-lifecycle#order-of-handlers).
:::

## Replies

A returned string is sent to the chat. For anything beyond plain text, use the methods of the [context](https://telegraf.js.org/classes/Context.html):

```typescript
@Hears(/^ping$/i)
ping() {
  return 'pong';
}

@Command('price')
async price(@Ctx() ctx: Context) {
  await ctx.replyWithHTML('Pizza: <b>$10</b>');
}
```

::: warning Don't return `ctx.reply()`
`return ctx.reply('Hi')` sends `Hi` and then `[object Object]`, because the module also sends what the method returned. Write `await` instead of `return`.
:::

## Commands

The text after a command is in `ctx.payload`:

```typescript
@Command('weather')
weather(@Ctx() ctx: Context & { payload: string }) {
  return `Weather in ${ctx.payload}: +20 °C`;
}
```

<div class="chat">

/weather New York

> Weather in New York: +20 °C

</div>

`ctx.args` is the same text split by spaces, where a quoted phrase stays one argument.

With `/start`, `ctx.payload` holds the parameter of a [deep link](https://core.telegram.org/bots/features#deep-linking): `https://t.me/your_bot?start=ref_15` gives you `ref_15`.

## Messages

`@Hears()` takes a regular expression or a string that has to match the whole message, case included. The groups of the expression are in `ctx.match`:

```typescript
@Hears(/^order (\d+)$/i)
order(@Ctx() ctx: Context & { match: RegExpExecArray }) {
  return `Order ${ctx.match[1]} is on its way`;
}
```

`@On()` takes a message type or an [update type](https://core.telegram.org/bots/api#update):

| Type | When it fires |
| --- | --- |
| `text`, `photo`, `video`, `voice`, `document`, `sticker`, `location`, `contact` | A message with this content |
| `message` | Any message |
| `edited_message` | A message was edited |
| `channel_post` | A post in a channel |
| `new_chat_members`, `left_chat_member` | Someone joined or left a group |
| `my_chat_member` | The bot was added, removed, blocked or given other rights |
| `pre_checkout_query`, `successful_payment` | Stages of a [payment](https://core.telegram.org/bots/payments) |

::: tip Filters from `telegraf/filters`
Telegraf marks strings like `'text'` as deprecated and suggests filters. `@On()` works with filters too, but its types don't know about them yet, so a cast is needed: `@On(message('text') as any)`.
:::

## Inline buttons

Build buttons with `Markup` from `telegraf`. The second argument of `button.callback()` is the `callback_data` by which `@Action()` recognizes the button:

```typescript
@Command('pizza')
async pizza(@Ctx() ctx: Context) {
  await ctx.reply(
    'Choose the size of the pizza',
    Markup.inlineKeyboard([
      Markup.button.callback('25 cm', 'size:25'),
      Markup.button.callback('35 cm', 'size:35'),
    ]),
  );
}

@Action(/^size:(\d+)$/)
async size(@Ctx() ctx: Context & { match: RegExpExecArray }) {
  await ctx.answerCbQuery();
  await ctx.editMessageText(`${ctx.match[1]} cm pizza is in the cart`);
}
```

<div class="chat">

/pizza

> Choose the size of the pizza
>
> `25 cm` `35 cm`

</div>

::: tip Answer every press
Without `ctx.answerCbQuery()` the button keeps showing a loading indicator.
:::

## Method arguments

| Decorator | Value |
| --- | --- |
| `@Ctx()` | Telegraf context |
| `@Message()`, `@Message('text')` | Message or one of its fields |
| `@Sender()`, `@Sender('first_name')` | User who sent the update or one of their fields |
| `@Next()` | Function that [passes the update on](/extras/update-lifecycle#order-of-handlers) to the next handler |

`@Message()` and `@Sender()` accept [pipes](/extras/nest-features#pipes). You can also [write your own](/extras/custom-decorators) decorators.

::: tip When `@Message()` is `undefined`
It reads `ctx.message`, which button presses, `edited_message` and `channel_post` don't have. Their message is in `ctx.msg`.
:::
