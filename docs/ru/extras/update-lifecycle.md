# Жизненный цикл обновления {#update-lifecycle}

Что происходит с обновлением от получения до ответа:

<div class="steps">

1. Выполняются [middleware](/ru/extras/middlewares) в том порядке, в котором они перечислены в `middlewares`.
2. Ищется обработчик: в классах с `@Composer()`, затем в [текущей сцене](/ru/extras/scenes) пользователя, затем в классах с `@Update()`.
3. Выполняются guards: глобальные, класса, метода.
4. Interceptors доходят до `next.handle()`.
5. Pipes обрабатывают `@Message()`, `@Sender()` и собственные param decorators.
6. Выполняется сам метод.
7. Interceptors выполняют код после `next.handle()`.
8. Возвращённое значение отправляется в чат.

</div>

Исключение на шагах 3–7 попадает в [exception filters](/ru/extras/nest-features#exception-filters). Ошибки в middleware и на шаге 8 до них не доходят: как и необработанные исключения, они только пишутся в лог, а бот берёт следующее обновление. Чтобы ошибку отправки поймал filter, отправляйте ответ из самого метода через `await ctx.reply()`.

::: tip `@Composer()` и сценам нужен `session()`
Без него на шаге 2 проверяются только классы с `@Update()`. Методы из `@Composer()` молча не срабатывают, а `ctx.scene.enter()` завершается ошибкой [`Cannot read properties of undefined`](/ru/extras/troubleshooting#cannot-read-properties-of-undefined-reading-enter).
:::

## Порядок обработчиков {#order-of-handlers}

Обновление получает первый подходящий обработчик. Внутри класса обработчики проверяются сверху вниз, внутри модуля — в порядке `providers`. Сначала идёт сам модуль, потом те, которые он импортирует.

Поэтому `@On('text')` в `AppModule` сработает раньше обработчиков из импортированных модулей, и команды до них не дойдут. Вынесите его в отдельный модуль и импортируйте последним:

```typescript
@Module({
  imports: [
    TelegrafModule.forRoot({ token: 'TELEGRAM_BOT_TOKEN' }),
    OrdersModule,
    SupportModule,
    FallbackModule, // здесь @On('text')
  ],
})
export class AppModule {}
```

Функция из `@Next()` передаёт обновление следующему подходящему обработчику:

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

## Долгие операции {#long-operations}

При long polling Telegraf получает обновления пачками и запрашивает следующую, только когда завершатся все обработчики текущей. Один обработчик, который десять секунд ждёт чужой API, останавливает бота для всех. При webhooks ждёт только тот же чат, но если ответа нет около минуты, Telegram присылает обновление повторно.

Ответьте сразу, а работу сделайте в фоне:

```typescript
@Command('report')
report(@Ctx() ctx: Context) {
  this.reportsService
    .build()
    .then((url) => ctx.replyWithDocument(url))
    .catch((error) => this.logger.error(error));

  return 'Готовлю отчёт…';
}
```

`catch()` здесь обязателен: exception filters эту ошибку не видят, и без него упадёт весь процесс. Если работа должна пережить перезапуск, отдайте её в [очередь](https://docs.nestjs.com/techniques/queues).

На обработчик отведено 90 секунд. После этого в логе появится `Promise timed out after 90000 milliseconds`, и бот перестанет ждать, хотя метод продолжит выполняться. Предел задаётся в `options.handlerTimeout`:

```typescript
TelegrafModule.forRoot({
  token: 'TELEGRAM_BOT_TOKEN',
  options: { handlerTimeout: 30_000 },
});
```
