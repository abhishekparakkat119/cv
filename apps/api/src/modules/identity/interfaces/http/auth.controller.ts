import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import {
  CurrentUser,
  Public,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { AuthService } from '../../application/auth.service';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  tenantId?: string;
}

class RefreshDto {
  @IsString()
  refreshToken!: string;
}

class MfaVerifyDto {
  @IsString()
  mfaToken!: string;

  @IsString()
  @MinLength(6)
  code!: string;
}

class SwitchTenantDto {
  @IsString()
  tenantId!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(
    @Body() body: LoginDto,
    @Req() req: { ip?: string; headers: Record<string, string | undefined> },
  ) {
    return this.auth.login(body.email, body.password, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      tenantId: body.tenantId,
    });
  }

  @Public()
  @Post('mfa/verify')
  verifyMfa(
    @Body() body: MfaVerifyDto,
    @Req() req: { ip?: string; headers: Record<string, string | undefined> },
  ) {
    return this.auth.verifyMfa(body.mfaToken, body.code, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Public()
  @Post('refresh')
  refresh(
    @Body() body: RefreshDto,
    @Req() req: { ip?: string; headers: Record<string, string | undefined> },
  ) {
    return this.auth.refresh(body.refreshToken, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Public()
  @Post('logout')
  logout(@Body() body: RefreshDto) {
    return this.auth.logout(body.refreshToken);
  }

  @ApiBearerAuth()
  @Post('switch-tenant')
  switchTenant(
    @CurrentUser() user: AuthUser,
    @Body() body: SwitchTenantDto,
    @Req() req: { ip?: string; headers: Record<string, string | undefined> },
  ) {
    return this.auth.switchTenant(user.userId, body.tenantId, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}

@ApiTags('Auth')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.userId);
  }
}
