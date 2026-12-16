import { Command, Ctx, Scene, SceneEnter, SceneLeave } from 'nestjs-telegraf';
import { HELLO_SCENE_ID } from '../../app.constants';
import { Context } from '../../interfaces/context.interface';

@Scene(HELLO_SCENE_ID)
export class RandomNumberScene {
  @SceneEnter()
  onSceneEnter(): string {
    return 'You are in a scene. Send /random or /leave';
  }

  @SceneLeave()
  onSceneLeave(): string {
    return 'You left the scene';
  }

  @Command(['rng', 'random'])
  onRandomCommand(): number {
    return 1 + Math.floor(Math.random() * 10);
  }

  @Command('leave')
  async onLeaveCommand(@Ctx() ctx: Context): Promise<void> {
    await ctx.scene.leave();
  }
}
