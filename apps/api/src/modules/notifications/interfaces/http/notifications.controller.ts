import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, MinLength } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { NotificationsService } from '../../application/notifications.service';

class CreateTemplateDto {
  @IsString() channel!: string;
  @IsString() @MinLength(1) code!: string;
  @IsOptional() @IsString() locale?: string;
  @IsOptional() @IsString() subject?: string;
  @IsString() @MinLength(1) body!: string;
}

class SendDto {
  @IsString() channel!: string;
  @IsString() @MinLength(1) to!: string;
  @IsOptional() @IsString() templateCode?: string;
  @IsOptional() @IsString() subject?: string;
  @IsOptional() @IsString() body?: string;
  @IsOptional() @IsObject() vars?: Record<string, string>;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('channels')
  @RequirePermissions('notifications.template.read')
  channels() {
    return this.notifications.listChannels();
  }

  @Get('templates')
  @RequirePermissions('notifications.template.read')
  templates(
    @RequestTenantId() tenantId: string,
    @Query('channel') channel?: string,
  ) {
    return this.notifications.listTemplates(tenantId, channel);
  }

  @Post('templates')
  @RequirePermissions('notifications.template.write')
  createTemplate(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateTemplateDto,
  ) {
    return this.notifications.createTemplate({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Post('send')
  @RequirePermissions('notifications.send')
  send(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: SendDto,
  ) {
    return this.notifications.send({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Get('dispatches')
  @RequirePermissions('notifications.dispatch.read')
  dispatches(@RequestTenantId() tenantId: string) {
    return this.notifications.listDispatches(tenantId);
  }
}
