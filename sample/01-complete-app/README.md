# Complete app

Two bots in one NestJS 12 application:

- **echo** replies with reversed text and shows a guard, a pipe, an interceptor and an exception filter;
- **greeter** shows a scene (`/scene`) and a wizard (`/wizard`).

The `include` option binds handlers to a specific bot, see [`src/app.module.ts`](src/app.module.ts).

## Run

Requires Node.js 20.19+ or 22.12+. Create two bots with [@BotFather](https://t.me/BotFather), then:

```bash
npm install
cp .env.example .env # put the bot tokens here
npm start
```
