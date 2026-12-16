# From v1 to v2

Version 2 works with Telegraf 4. Some decorators and types were renamed along the way.

## Install Telegraf 4

`nestjs-telegraf` used to install Telegraf 3 for you. Telegraf 4 is installed separately:

```bash
npm i nestjs-telegraf@2 telegraf@4
```

The [4.0 release notes](https://github.com/telegraf/telegraf/releases/tag/v4.0.0) list the changes in Telegraf itself.

## Remove the `Telegraf` prefix

Instead of `@TelegrafOn()`, `@TelegrafHelp()` and other decorators with the prefix, write `@On()`, `@Help()` and so on.

## Add the `@Update()` decorator

Handlers are now looked up only in classes with `@Update()`, `@Composer()`, `@Scene()` and `@Wizard()`. In v1 they could be in any provider:

```typescript
import { Injectable } from '@nestjs/common'; // [!code --]
import { Context, TelegrafCommand } from 'nestjs-telegraf'; // [!code --]
import { Command, Ctx, Update } from 'nestjs-telegraf'; // [!code ++]
import { Context } from 'telegraf'; // [!code ++]

@Injectable() // [!code --]
@Update() // [!code ++]
export class CatsUpdate {
  @TelegrafCommand('cats') // [!code --]
  @Command('cats') // [!code ++]
  async cats(
    ctx: Context, // [!code --]
    @Ctx() ctx: Context, // [!code ++]
  ) {
    await ctx.reply('Meow.');
  }
}
```

Treat `@Update()` like `@Controller()`, but for Telegram updates.

## Replace `return` with `await`

Version 1 ignored the value returned by a handler. Version 2 sends it to the chat, so `return ctx.reply('Meow.')` also sends `[object Object]`. Write `await ctx.reply('Meow.')`.

## Update the imports

Import `Context` from `telegraf`, as in the example above. `Telegraf` from the same package replaces `TelegrafProvider`:

```typescript
constructor(@InjectBot() private bot: TelegrafProvider) {} // [!code --]
constructor(@InjectBot() private bot: Telegraf) {} // [!code ++]
```

`Markup`, `session` and `Composer` come from `telegraf` too, and `BaseScene`, `WizardScene` and `Stage` are in its `Scenes`. The `Composer` in `nestjs-telegraf` is now a [decorator](/extras/scenes#commands-available-in-any-scene). `Extra` and `@Entity()` have been removed.

Instead of `app.get('TelegrafProvider')` write `app.get(getBotToken())`.
