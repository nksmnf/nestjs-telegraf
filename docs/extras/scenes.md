# Scenes and wizards

You need a scene when a conversation doesn't fit into one message. While the user is in a scene, its handlers get the messages before the classes with `@Update()`. A wizard is a scene divided into steps.

The current scene is stored in the session, so `session()` is required:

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

Add scenes and wizards to `providers`, like classes with `@Update()`.

## Scenes

`/support` opens a scene that waits for a description of the problem and creates a ticket:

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
    return 'Describe the problem in one message or send /cancel';
  }

  @Command('cancel')
  async cancel(@Ctx() ctx: Scenes.SceneContext) {
    await ctx.scene.leave();
    return 'Request cancelled';
  }

  @On('text')
  async create(@Ctx() ctx: Scenes.SceneContext, @Message('text') text: string) {
    const ticket = await this.supportService.createTicket(text);
    await ctx.scene.leave();
    return `Ticket ${ticket.id} created, we will reply within an hour`;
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

> Describe the problem in one message or send /cancel

The courier is an hour late

> Ticket 42 created, we will reply within an hour

</div>

A method with `@SceneEnter()` runs when the user enters the scene, and one with `@SceneLeave()` when they leave it. To move between scenes, use `ctx.scene`:

```typescript
// Enter the scene and put data in ctx.scene.state
await ctx.scene.enter('support', { orderId: 15 });

// Leave and enter again, the data is kept
await ctx.scene.reenter();

// Leave the scene, the data is deleted
await ctx.scene.leave();
```

::: tip Messages the scene doesn't expect
If none of its handlers match, the update goes on to the classes with `@Update()`. To keep it in the scene, add `@On('message')` as the last handler.
:::

## Wizards

This wizard asks for an address, then for a phone number:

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
    return 'Where should we deliver the order?';
  }

  @WizardStep(2)
  @On('text')
  address(@Ctx() ctx: OrderContext, @Message('text') address: string) {
    ctx.wizard.state.address = address;
    ctx.wizard.next();
    return 'What is your phone number?';
  }

  @WizardStep(3)
  @Hears(/^\+?\d{10,15}$/)
  async phone(@Ctx() ctx: OrderContext, @Message('text') phone: string) {
    const { address } = ctx.wizard.state;
    await ctx.scene.leave();
    return `Order accepted: ${address}, ${phone}`;
  }

  @WizardStep(3)
  wrongPhone() {
    return 'This is not a phone number, try again';
  }

  @Command('cancel')
  async cancel(@Ctx() ctx: OrderContext) {
    await ctx.scene.leave();
    return 'Order cancelled';
  }
}
```

:::

<div class="chat">

/order

> Where should we deliver the order?

221B Baker Street

> What is your phone number?

later

> This is not a phone number, try again

+442079460958

> Order accepted: 221B Baker Street, +442079460958

</div>

The first step runs right after `ctx.scene.enter('order')`, so ask the first question in it. With a `@SceneEnter()` method the order is different: that method runs on entry, and the first step gets the next message.

`ctx.wizard.next()` only sets the step for the next message. There are also `back()` and `selectStep(0)`, where `0` is the first step. The answers are kept in `ctx.wizard.state`, the same object as `ctx.scene.state`.

A step can have several methods. Put the most general one last, like `wrongPhone()`. Methods without `@WizardStep()` work on any step and are checked before the methods of the step, so `/cancel` isn't saved as an address.

## Commands available in any scene

Add classes with `@Composer()` to `providers` too. They are checked before the scene, so their commands work in the middle of any dialog:

::: code-group

```typescript [src/common.composer.ts]
import { Composer, Ctx, Start } from 'nestjs-telegraf';
import { Scenes } from 'telegraf';

@Composer()
export class CommonComposer {
  @Start()
  async start(@Ctx() ctx: Scenes.SceneContext) {
    await ctx.scene.leave();
    return 'Main menu';
  }
}
```

:::

::: warning Updates without a chat
A session is tied to a user and a chat. `inline_query`, `pre_checkout_query` and `shipping_query` come without a chat and never get into a scene, so handle them in a class with `@Update()`.
:::

## Context types

Handlers that use `ctx.scene` need the `Scenes.SceneContext` type from `telegraf`, and wizard steps need `Scenes.WizardContext`. For the rest, `Context` is enough. The scene types describe `state` as a plain `object`, so add your own fields to it, as in `OrderContext` above.

## Scenes created without decorators

A scene written in plain Telegraf can be added through the `TELEGRAF_STAGE` provider:

```typescript
constructor(@Inject(TELEGRAF_STAGE) stage: Scenes.Stage<Scenes.SceneContext>) {
  stage.register(legacyScene);
}
```

::: warning Don't create your own `Stage`
The module adds its own after `middlewares` anyway. It replaces yours, and `ctx.scene.enter()` fails with `Can't find scene`.
:::
