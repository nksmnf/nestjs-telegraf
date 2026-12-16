import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { TelegrafExecutionContext, TelegrafException } from 'nestjs-telegraf';
import { Context } from '../../interfaces/context.interface';

@Injectable()
export class AdminGuard implements CanActivate {
  private readonly adminIds = (process.env.ADMIN_IDS ?? '')
    .split(',')
    .map(Number);

  canActivate(context: ExecutionContext): boolean {
    const ctx = TelegrafExecutionContext.create(context);
    const { from } = ctx.getContext<Context>();

    const isAdmin = from !== undefined && this.adminIds.includes(from.id);
    if (!isAdmin) {
      throw new TelegrafException('You are not an admin');
    }

    return true;
  }
}
