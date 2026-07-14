import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';
import { CurrentUser, type AuthUser } from '../../../../shared/decorators/auth.decorators';
import { MfaService } from '../../application/mfa.service';

class MfaCodeDto {
  @IsString()
  @MinLength(6)
  code!: string;
}

@ApiTags('Security')
@ApiBearerAuth()
@Controller('security/mfa')
export class MfaController {
  constructor(private readonly mfa: MfaService) {}

  /** Self-service TOTP enrollment for the authenticated user. */
  @Post('setup')
  setup(@CurrentUser() user: AuthUser) {
    return this.mfa.setupTotp(user.userId);
  }

  @Post('confirm')
  confirm(@CurrentUser() user: AuthUser, @Body() body: MfaCodeDto) {
    return this.mfa.confirmSetup(user.userId, body.code);
  }

  @Post('disable')
  disable(@CurrentUser() user: AuthUser, @Body() body: MfaCodeDto) {
    return this.mfa.disable(user.userId, body.code);
  }
}
