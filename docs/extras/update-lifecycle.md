# Update lifecycle

What happens to an update between its arrival and the reply:

<div class="steps">

1. [Middlewares](/extras/middlewares) run in the order in which they are listed in `middlewares`.
2. A handler is looked up in classes with `@Composer()`, then in the [current scene](/extras/scenes) of the user, then in classes with `@Update()`.
3. Guards run: global, class, method.
4. Interceptors run up to `next.handle()`.
5. Pipes process `@Message()`, `@Sender()` and your own param decorators.
6. The method runs.
7. Interceptors run the code after `next.handle()`.
8. The returned value is sent to the chat.

</div>

An exception at steps 3–7 goes to the [exception filters](/extras/nest-features#exception-filters). Errors in middlewares and at step 8 don't reach them: like unhandled exceptions, they are only logged, and the bot takes the next update. To catch a failed reply with a filter, send it from the method with `await ctx.reply()`.

::: tip Composers and scenes need `session()`
Without it step 2 checks only the classes with `@Update()`. Methods from `@Composer()` silently don't run, and `ctx.scene.enter()` fails with [`Cannot read properties of undefined`](/extras/troubleshooting#cannot-read-properties-of-undefined-reading-enter).
:::

## Order of handlers

The first matching handler gets the update. Within a class they are checked from top to bottom, within a module in the order of `providers`. The module itself comes first, then the modules it imports.

So `@On('text')` in `AppModule` runs before the handlers of the imported modules, and commands never reach them. Move it to a module of its own and import that one last:

```typescript
@Module({
  imports: [
    TelegrafModule.forRoot({ token: 'TELEGRAM_BOT_TOKEN' }),
    OrdersModule,
    SupportModule,
    FallbackModule, // @On('text') is here
  ],
})
export class AppModule {}
```

The function from `@Next()` passes the update on to the next matching handler:

```typescript
@On('message')
async saveActivity(
  @Sender('id') userId: number,
  @Next() next: () => Promise<void>,
) {
  await this.usersService.updateLastSeen(userId);
  await next();
}
```

## Long operations

With long polling Telegraf gets updates in batches and asks for the next one only when all handlers of the current batch have finished. One handler that spends ten seconds on somebody else's API stops the bot for everyone. With webhooks only the same chat waits, but after about a minute without a response Telegram sends the update again.

Reply at once and do the work in the background:

```typescript
@Command('report')
report(@Ctx() ctx: Context) {
  this.reportsService
    .build()
    .then((url) => ctx.replyWithDocument(url))
    .catch((error) => this.logger.error(error));

  return 'Preparing the report…';
}
```

`catch()` is required here: exception filters don't see this error, and without it the whole process crashes. If the work has to survive a restart, put it in a [queue](https://docs.nestjs.com/techniques/queues).

A handler has 90 seconds. After that `Promise timed out after 90000 milliseconds` appears in the log and the bot stops waiting, although the method keeps running. The limit is set in `options.handlerTimeout`:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  options: { handlerTimeout: 30_000 },
});
```
