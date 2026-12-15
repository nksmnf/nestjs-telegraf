import 'reflect-metadata';
import { strict as assert } from 'node:assert';
import { afterEach, beforeEach, test } from 'node:test';
import {
  CanActivate,
  ExecutionContext,
  INestApplicationContext,
  Injectable,
  Module,
  ModuleMetadata,
  UseGuards,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  Context as TelegrafContext,
  Scenes,
  session,
  Telegraf,
} from 'telegraf';
import {
  Command,
  Ctx,
  getBotToken,
  InjectBot,
  Message,
  On,
  Start,
  TelegrafExecutionContext,
  TelegrafModule,
  TelegrafModuleOptions,
  Update,
  Wizard,
  WizardStep,
} from '../lib';
import { FakeBotApi, textUpdate } from './fake-bot-api';

const log: string[] = [];
let api: FakeBotApi;
let apiRoot: string;
let app: INestApplicationContext | undefined;

const options = (
  extra: Partial<TelegrafModuleOptions> = {},
): TelegrafModuleOptions => ({
  token: '1:test',
  options: { telegram: { apiRoot } },
  middlewares: [session()],
  ...extra,
});

const start = async (metadata: ModuleMetadata) => {
  class AppModule {}
  Module(metadata)(AppModule);
  // Nest 12 logs shutdown hook errors instead of throwing them
  const errors: unknown[] = [];
  const logger = {
    log: () => undefined,
    warn: () => undefined,
    error: (...args: unknown[]) => errors.push(args),
  };
  app = await NestFactory.createApplicationContext(AppModule, {
    logger,
    abortOnError: false,
  });
  return { app, errors };
};

const send = (bot: Telegraf, text: string) => {
  bot.botInfo ??= {
    id: 1,
    is_bot: true,
    first_name: 'Test',
    username: 'test_bot',
  } as any;
  return bot.handleUpdate(textUpdate(text) as any);
};

@Injectable()
class Greeter {
  greet() {
    return 'hello from service';
  }
}

@Injectable()
class DenyGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const ctx = TelegrafExecutionContext.create(context);
    log.push(`guard:${ctx.getType()}:${ctx.getContext().from.id}`);
    return false;
  }
}

@Update()
class AppUpdate {
  constructor(
    private readonly greeter: Greeter,
    @InjectBot() readonly bot: Telegraf,
  ) {}

  @Start()
  onStart() {
    return this.greeter.greet();
  }

  @Command('wizard')
  onWizard(@Ctx() ctx: Scenes.WizardContext) {
    return void ctx.scene.enter('wizard');
  }

  @Command('secret')
  @UseGuards(DenyGuard)
  onSecret() {
    log.push('secret');
  }

  @On('text')
  onText(@Message('text') text: string, @Ctx() ctx: TelegrafContext) {
    log.push(`text:${text}:${ctx.chat.id}`);
  }
}

@Wizard('wizard')
class AppWizard {
  @WizardStep(1)
  first(@Ctx() ctx: Scenes.WizardContext) {
    log.push('step1');
    ctx.wizard.next();
  }

  @WizardStep(2)
  second(@Ctx() ctx: Scenes.WizardContext) {
    log.push('step2');
    return void ctx.scene.leave();
  }
}

const providers = [Greeter, AppUpdate, AppWizard];

beforeEach(async () => {
  log.length = 0;
  api = new FakeBotApi();
  apiRoot = await api.start();
});

afterEach(async () => {
  await app?.close().catch(() => undefined);
  app = undefined;
  await api.stop();
});

test('replies with the value returned by a handler', async () => {
  const { app } = await start({
    imports: [TelegrafModule.forRoot(options({ launchOptions: false }))],
    providers,
  });
  await send(app.get(getBotToken()), '/start');
  assert.equal(api.sent('sendMessage')[0].text, 'hello from service');
});

test('injects @Message() and @Ctx() params', async () => {
  const { app } = await start({
    imports: [TelegrafModule.forRoot(options({ launchOptions: false }))],
    providers,
  });
  await send(app.get(getBotToken()), 'ping');
  assert.deepEqual(log, ['text:ping:5']);
});

test('walks through wizard steps and falls back to regular handlers', async () => {
  const { app } = await start({
    imports: [TelegrafModule.forRoot(options({ launchOptions: false }))],
    providers,
  });
  const bot = app.get(getBotToken());
  for (const text of ['/wizard', 'a', 'b']) await send(bot, text);
  assert.deepEqual(log, ['step1', 'step2', 'text:b:5']);
});

test('runs guards with the telegraf execution context', async () => {
  const { app } = await start({
    imports: [TelegrafModule.forRoot(options({ launchOptions: false }))],
    providers: [...providers, DenyGuard],
  });
  await send(app.get(getBotToken()), '/secret');
  assert.deepEqual(log, ['guard:telegraf:5']);
});

test('registers a named bot with forRootAsync', async () => {
  @Update()
  class NamedUpdate {
    @On('text')
    onText() {
      log.push('named');
    }
  }
  const { app } = await start({
    imports: [
      TelegrafModule.forRootAsync({
        botName: 'named',
        useFactory: async () => options({ launchOptions: false }),
      }),
    ],
    providers: [NamedUpdate],
  });
  await send(app.get(getBotToken('named')), 'ping');
  assert.deepEqual(log, ['named']);
});

test('receives updates via long polling and stops cleanly', async () => {
  const { app, errors } = await start({
    imports: [TelegrafModule.forRoot(options())],
    providers,
  });
  await api.waitFor('getUpdates');
  api.push(textUpdate('/start'));
  assert.equal((await api.waitFor('sendMessage')).text, 'hello from service');
  await app.close();
  assert.deepEqual(errors, []);
});

test('closes the app when the bot was never launched', async () => {
  const { app, errors } = await start({
    imports: [TelegrafModule.forRoot(options({ launchOptions: false }))],
    providers,
  });
  await app.close();
  assert.deepEqual(errors, []);
});

test('does not swallow other shutdown errors', async () => {
  const { app, errors } = await start({
    imports: [TelegrafModule.forRoot(options({ launchOptions: false }))],
    providers,
  });
  app.get(getBotToken()).stop = () => {
    throw new Error('boom');
  };
  // Nest 10 and 11 rethrow hook errors, Nest 12 only logs them
  const thrown = await app.close().then(
    () => undefined,
    (error) => error,
  );
  assert.match(String(thrown ?? errors.flat().join()), /boom/);
});
