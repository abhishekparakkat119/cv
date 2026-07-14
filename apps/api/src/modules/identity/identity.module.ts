import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { AuditModule } from '../audit/audit.module';
import { AuthController, MeController } from './interfaces/http/auth.controller';
import { UsersController } from './interfaces/http/users.controller';
import { RolesController } from './interfaces/http/roles.controller';
import { MfaController } from './interfaces/http/mfa.controller';
import { AuthService } from './application/auth.service';
import { UsersService } from './application/users.service';
import { MfaService } from './application/mfa.service';

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? 'dev-secret-change-me',
      signOptions: {
        expiresIn: process.env.JWT_ACCESS_TTL ?? '15m',
      },
    }),
    AuditModule,
  ],
  controllers: [AuthController, MeController, UsersController, RolesController, MfaController],
  providers: [
    AuthService,
    UsersService,
    MfaService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AuthService, UsersService, MfaService],
})
export class IdentityModule {}
