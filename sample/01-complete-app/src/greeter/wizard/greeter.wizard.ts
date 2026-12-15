import { Ctx, Message, On, Wizard, WizardStep } from 'nestjs-telegraf';
import { WIZARD_SCENE_ID } from '../../app.constants';
import { Scenes } from 'telegraf';

type WizardContext = Scenes.WizardContext & {
  wizard: { state: { name?: string } };
};

@Wizard(WIZARD_SCENE_ID)
export class GreeterWizard {
  @WizardStep(1)
  async onSceneEnter(@Ctx() ctx: WizardContext): Promise<string> {
    console.log('Enter to scene');
    ctx.wizard.next();
    return 'Welcome to wizard scene ✋ Send me your name';
  }

  @On('text')
  @WizardStep(2)
  async onName(
    @Ctx() ctx: WizardContext,
    @Message() msg: { text: string },
  ): Promise<string> {
    console.log('Enter to step 2');
    ctx.wizard.state.name = msg.text;
    ctx.wizard.next();
    return 'Send me where are you from';
  }

  @On('text')
  @WizardStep(3)
  async onLocation(
    @Ctx() ctx: WizardContext,
    @Message() msg: { text: string },
  ): Promise<string> {
    console.log('Enter to step 3');
    await ctx.scene.leave();
    return `Hello ${ctx.wizard.state.name} from ${msg.text}. I'm Greeter bot from 127.0.0.1 👋`;
  }
}
