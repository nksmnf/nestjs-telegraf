import {
  Action,
  Command,
  Ctx,
  Hears,
  Sender,
  Start,
  Update,
} from 'nestjs-telegraf';
import { Markup } from 'telegraf';
import { Context } from '../interfaces/context.interface';
import { HELLO_SCENE_ID, WIZARD_SCENE_ID } from '../app.constants';
import { UpdateType } from '../common/decorators/update-type.decorator';

@Update()
export class GreeterUpdate {
  @Start()
  onStart(): string {
    return 'Say hello, or send /menu, /scene or /wizard';
  }

  @Command('menu')
  async onMenu(@Ctx() ctx: Context): Promise<void> {
    await ctx.reply(
      'How are you?',
      Markup.inlineKeyboard([
        Markup.button.callback('Good', 'mood:good'),
        Markup.button.callback('Bad', 'mood:bad'),
      ]),
    );
  }

  @Action(/^mood:(good|bad)$/)
  async onMood(@Ctx() ctx: Context & { match: RegExpExecArray }) {
    await ctx.answerCbQuery();
    return ctx.match[1] === 'good' ? 'Great!' : 'It will get better';
  }

  @Hears(['hi', 'hello', 'hey', 'qq'])
  onGreetings(
    @UpdateType() updateType: Context['updateType'],
    @Sender('first_name') firstName: string,
  ): string {
    console.log(`Update type: ${updateType}`);
    return `Hey ${firstName}`;
  }

  @Command('scene')
  async onSceneCommand(@Ctx() ctx: Context): Promise<void> {
    await ctx.scene.enter(HELLO_SCENE_ID);
  }

  @Command('wizard')
  async onWizardCommand(@Ctx() ctx: Context): Promise<void> {
    await ctx.scene.enter(WIZARD_SCENE_ID);
  }
}
