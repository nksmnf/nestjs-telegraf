# Сцены и wizard {#scenes-and-wizards}

Сцена нужна, когда разговор не укладывается в одно сообщение. Пока пользователь в сцене, её обработчики получают сообщения раньше классов с `@Update()`. Wizard — это сцена, разбитая на шаги.

Текущая сцена хранится в сессии, поэтому `session()` обязателен:

::: code-group

```typescript [src/app.module.ts] {13,16}
import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { session } from 'telegraf';
import { AppUpdate } from './app.update.js';
import { OrderWizard } from './order/order.wizard.js';
import { SupportScene } from './support/support.scene.js';
import { SupportService } from './support/support.service.js';

@Module({
  imports: [
    TelegrafModule.forRoot({
      token: 'TELEGRAM_BOT_TOKEN',
      middlewares: [session()],
    }),
  ],
  providers: [AppUpdate, SupportScene, SupportService, OrderWizard],
})
export class AppModule {}
```

:::

Сцены и wizard добавляются в `providers`, как и классы с `@Update()`.

## Сцены {#scenes}

Команда `/support` открывает сцену, которая ждёт описание проблемы и создаёт обращение:

::: code-group

```typescript [src/support/support.scene.ts]
import { Command, Ctx, Message, On, Scene, SceneEnter } from 'nestjs-telegraf';
import { Scenes } from 'telegraf';
import { SupportService } from './support.service.js';

@Scene('support')
export class SupportScene {
  constructor(private readonly supportService: SupportService) {}

  @SceneEnter()
  enter() {
    return 'Опишите проблему одним сообщением или отправьте /cancel';
  }

  @Command('cancel')
  async cancel(@Ctx() ctx: Scenes.SceneContext) {
    await ctx.scene.leave();
    return 'Обращение отменено';
  }

  @On('text')
  async create(@Ctx() ctx: Scenes.SceneContext, @Message('text') text: string) {
    const ticket = await this.supportService.createTicket(text);
    await ctx.scene.leave();
    return `Обращение ${ticket.id} создано, ответим в течение часа`;
  }
}
```

```typescript [src/app.update.ts]
import { Command, Ctx, Update } from 'nestjs-telegraf';
import { Scenes } from 'telegraf';

@Update()
export class AppUpdate {
  @Command('support')
  async support(@Ctx() ctx: Scenes.SceneContext) {
    await ctx.scene.enter('support');
  }

  @Command('order')
  async order(@Ctx() ctx: Scenes.SceneContext) {
    await ctx.scene.enter('order');
  }
}
```

:::

<div class="chat">

/support

> Опишите проблему одним сообщением или отправьте /cancel

Курьер опаздывает на час

> Обращение 42 создано, ответим в течение часа

</div>

Метод с `@SceneEnter()` выполняется при входе в сцену, с `@SceneLeave()` — при выходе. Переходами управляет `ctx.scene`:

```typescript
// Войти в сцену и положить данные в ctx.scene.state
await ctx.scene.enter('support', { orderId: 15 });

// Выйти и войти снова, данные сохранятся
await ctx.scene.reenter();

// Выйти из сцены, данные удалятся
await ctx.scene.leave();
```

::: tip Сообщения, которых сцена не ждёт
Если ни один её обработчик не подошёл, обновление попадёт в классы с `@Update()`. Чтобы оно осталось в сцене, добавьте последним `@On('message')`.
:::

## Wizard {#wizards}

Этот wizard спрашивает адрес, а потом номер телефона:

::: code-group

```typescript [src/order/order.wizard.ts]
import {
  Command,
  Ctx,
  Hears,
  Message,
  On,
  Wizard,
  WizardStep,
} from 'nestjs-telegraf';
import { Scenes } from 'telegraf';

type OrderContext = Scenes.WizardContext & {
  wizard: { state: { address?: string } };
};

@Wizard('order')
export class OrderWizard {
  @WizardStep(1)
  start(@Ctx() ctx: OrderContext) {
    ctx.wizard.next();
    return 'Куда доставить заказ?';
  }

  @WizardStep(2)
  @On('text')
  address(@Ctx() ctx: OrderContext, @Message('text') address: string) {
    ctx.wizard.state.address = address;
    ctx.wizard.next();
    return 'Какой у вас номер телефона?';
  }

  @WizardStep(3)
  @Hears(/^\+?\d{10,15}$/)
  async phone(@Ctx() ctx: OrderContext, @Message('text') phone: string) {
    const { address } = ctx.wizard.state;
    await ctx.scene.leave();
    return `Заказ принят: ${address}, ${phone}`;
  }

  @WizardStep(3)
  wrongPhone() {
    return 'Это не номер телефона, попробуйте ещё раз';
  }

  @Command('cancel')
  async cancel(@Ctx() ctx: OrderContext) {
    await ctx.scene.leave();
    return 'Заказ отменён';
  }
}
```

:::

<div class="chat">

/order

> Куда доставить заказ?

Тверская, 1

> Какой у вас номер телефона?

позже

> Это не номер телефона, попробуйте ещё раз

+79990000000

> Заказ принят: Тверская, 1, +79990000000

</div>

Первый шаг выполняется сразу после `ctx.scene.enter('order')`, поэтому первый вопрос задавайте в нём. С методом `@SceneEnter()` порядок другой: при входе выполнится он, а первый шаг получит следующее сообщение.

`ctx.wizard.next()` только запоминает, какой шаг получит следующее сообщение. Есть ещё `back()` и `selectStep(0)`, где `0` — первый шаг. Ответы хранятся в `ctx.wizard.state` — это тот же объект, что и `ctx.scene.state`.

На одном шаге может быть несколько методов. Самый общий ставьте последним, как `wrongPhone()`. Методы без `@WizardStep()` работают на любом шаге и проверяются раньше методов шага, поэтому `/cancel` не запишется как адрес.

## Команды, доступные в любой сцене {#commands-available-in-any-scene}

Классы с `@Composer()` тоже добавляются в `providers`. Они проверяются раньше сцены, поэтому их команды срабатывают посреди любого диалога:

::: code-group

```typescript [src/common.composer.ts]
import { Composer, Ctx, Start } from 'nestjs-telegraf';
import { Scenes } from 'telegraf';

@Composer()
export class CommonComposer {
  @Start()
  async start(@Ctx() ctx: Scenes.SceneContext) {
    await ctx.scene.leave();
    return 'Главное меню';
  }
}
```

:::

::: warning Обновления без чата
Сессия привязана к пользователю и чату. У `inline_query`, `pre_checkout_query` и `shipping_query` чата нет, в сцену они не попадают, поэтому обрабатывайте их в классе с `@Update()`.
:::

## Типы контекста {#context-types}

Обработчикам, которые обращаются к `ctx.scene`, нужен тип `Scenes.SceneContext` из `telegraf`, шагам wizard — `Scenes.WizardContext`. Остальным хватит `Context`. В типах сцен `state` описан просто как `object`, поэтому добавьте в него свои поля, как в `OrderContext` выше.

## Сцены без декораторов {#scenes-created-without-decorators}

Сцену, написанную на чистом Telegraf, можно добавить через провайдер `TELEGRAF_STAGE`:

```typescript
constructor(@Inject(TELEGRAF_STAGE) stage: Scenes.Stage<Scenes.SceneContext>) {
  stage.register(legacyScene);
}
```

::: warning Не создавайте собственный `Stage`
Модуль всё равно добавит свой после `middlewares`. Он заменит ваш, и `ctx.scene.enter()` завершится ошибкой `Can't find scene`.
:::
