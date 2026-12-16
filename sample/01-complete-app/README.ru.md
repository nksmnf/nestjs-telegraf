# Полный пример

[English version](README.md)

Два бота в одном приложении на NestJS 12. [app.module.ts](src/app.module.ts) подключает их и через `include` даёт каждому свои обработчики.

| Бот | Что отправить | Что показывает |
| --- | --- | --- |
| echo | любой текст | [pipe](src/common/pipes/reverse-text.pipe.ts), [interceptor](src/common/interceptors/response-time.interceptor.ts) |
| echo | `/start` | доступ к другому боту через `@InjectBot()`: [echo.update.ts](src/echo/echo.update.ts) |
| echo | `/admin` | [guard](src/common/guards/admin.guard.ts) и [exception filter](src/common/filters/telegraf-exception.filter.ts) |
| greeter | `hi` | `@Sender()` и [custom decorator](src/common/decorators/update-type.decorator.ts) |
| greeter | `/menu` | inline-кнопки и `@Action()`: [greeter.update.ts](src/greeter/greeter.update.ts) |
| greeter | `/scene` | [сцена](src/greeter/scenes/random-number.scene.ts) |
| greeter | `/wizard` | [wizard](src/greeter/wizard/greeter.wizard.ts) |

## Prerequisites

- Node.js 24 (рекомендуется), 22.12+ или 20.19+.
- Два бота, созданные в [@BotFather](https://t.me/BotFather).

## Запуск

```bash
npm install
cp .env.example .env
```

Впишите токены ботов в `.env`. Чтобы пользоваться командой `/admin`, добавьте свой Telegram ID в `ADMIN_IDS`. Затем запустите приложение:

```bash
npm start
```
