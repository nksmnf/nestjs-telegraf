# Complete app

[Русская версия](README.ru.md)

Two bots in one NestJS 12 application. [app.module.ts](src/app.module.ts) connects them and gives each its own handlers with `include`.

| Bot | Try | What it shows |
| --- | --- | --- |
| echo | any text | [pipe](src/common/pipes/reverse-text.pipe.ts), [interceptor](src/common/interceptors/response-time.interceptor.ts) |
| echo | `/start` | access to another bot with `@InjectBot()`: [echo.update.ts](src/echo/echo.update.ts) |
| echo | `/admin` | [guard](src/common/guards/admin.guard.ts) and [exception filter](src/common/filters/telegraf-exception.filter.ts) |
| greeter | `hi` | `@Sender()` and a [custom decorator](src/common/decorators/update-type.decorator.ts) |
| greeter | `/menu` | inline buttons and `@Action()`: [greeter.update.ts](src/greeter/greeter.update.ts) |
| greeter | `/scene` | [scene](src/greeter/scenes/random-number.scene.ts) |
| greeter | `/wizard` | [wizard](src/greeter/wizard/greeter.wizard.ts) |

## Prerequisites

- Node.js 24 (recommended), 22.12+ or 20.19+.
- Two bots created with [@BotFather](https://t.me/BotFather).

## Run

```bash
npm install
cp .env.example .env
```

Put the bot tokens in `.env`. To use `/admin`, add your Telegram user id to `ADMIN_IDS`. Then start the application:

```bash
npm start
```
