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
    ctx.wizard.next();
    return 'What is your name?';
  }

  @On('text')
  @WizardStep(2)
  async onName(
    @Ctx() ctx: WizardContext,
    @Message() msg: { text: string },
  ): Promise<string> {
    ctx.wizard.state.name = msg.text;
    ctx.wizard.next();
    return 'Where are you from?';
  }

  @On('text')
  @WizardStep(3)
  async onLocation(
    @Ctx() ctx: WizardContext,
    @Message() msg: { text: string },
  ): Promise<string> {
    await ctx.scene.leave();
    return `Hello ${ctx.wizard.state.name} from ${msg.text}`;
  }
}
