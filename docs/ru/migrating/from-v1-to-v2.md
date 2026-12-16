# С v1 на v2 {#from-v1-to-v2}

Вторая версия работает с Telegraf 4. Заодно поменялись имена некоторых декораторов и типов.

## Установите Telegraf 4 {#install-telegraf-4}

Раньше `nestjs-telegraf` сам устанавливал Telegraf 3. Теперь Telegraf 4 ставится отдельно:

```bash
npm i nestjs-telegraf@2 telegraf@4
```

Изменения в самом Telegraf перечислены в [описании релиза 4.0](https://github.com/telegraf/telegraf/releases/tag/v4.0.0).

## Уберите префикс `Telegraf` {#remove-the-telegraf-prefix}

Вместо `@TelegrafOn()`, `@TelegrafHelp()` и других декораторов с префиксом пишите `@On()`, `@Help()` и так далее.

## Добавьте декоратор `@Update()` {#add-the-update-decorator}

Обработчики теперь ищутся только в классах с `@Update()`, `@Composer()`, `@Scene()` и `@Wizard()`. В v1 они могли быть в любом провайдере:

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
    await ctx.reply('Мяу.');
  }
}
```

`@Update()` для бота — то же, что `@Controller()` для HTTP.

## Замените `return` на `await` {#replace-return-with-await}

Первая версия игнорировала значение, которое вернул обработчик. Вторая отправляет его в чат, поэтому `return ctx.reply('Мяу.')` отправит ещё и `[object Object]`. Пишите `await ctx.reply('Мяу.')`.

## Обновите импорты {#update-the-imports}

`Context` импортируйте из `telegraf`, как в примере выше. Оттуда же берётся `Telegraf`, который заменил `TelegrafProvider`:

```typescript
constructor(@InjectBot() private bot: TelegrafProvider) {} // [!code --]
constructor(@InjectBot() private bot: Telegraf) {} // [!code ++]
```

`Markup`, `session` и `Composer` тоже импортируйте из `telegraf`, а `BaseScene`, `WizardScene` и `Stage` лежат там в `Scenes`. `Composer` из `nestjs-telegraf` теперь [декоратор](/ru/extras/scenes#commands-available-in-any-scene). `Extra` и `@Entity()` удалены.

Вместо `app.get('TelegrafProvider')` пишите `app.get(getBotToken())`.
