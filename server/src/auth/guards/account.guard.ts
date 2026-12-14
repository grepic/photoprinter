import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

/**
 * Use after JwtAuthGuard. Guests may upload and edit; addresses, payments and orders
 * need a real account. The code lets the app send the person to sign up.
 */
@Injectable()
export class AccountGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    if (ctx.switchToHttp().getRequest().user?.role === 'guest') {
      throw new ForbiddenException({ statusCode: 403, code: 'ACCOUNT_REQUIRED', message: 'Sign in or create an account to continue' });
    }
    return true;
  }
}
