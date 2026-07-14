import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { TasksService } from '../../application/tasks.service';

class CreateTaskDto {
  @IsString() @MinLength(1) title!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() dueAt?: string;
  @IsOptional() @IsString() reminderAt?: string;
  @IsOptional() @IsUUID() assigneeId?: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsUUID() leadId?: string;
}

class TaskStatusDto {
  @IsIn(['open', 'done', 'cancelled']) status!: 'open' | 'done' | 'cancelled';
}

@ApiTags('CRM')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('crm/tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @RequirePermissions('crm.task.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('status') status?: 'open' | 'done' | 'cancelled',
    @Query('assigneeId') assigneeId?: string,
  ) {
    return this.tasks.list(tenantId, { status, assigneeId });
  }

  @Post()
  @RequirePermissions('crm.task.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateTaskDto,
  ) {
    return this.tasks.create({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('crm.task.write')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() body: TaskStatusDto,
  ) {
    return this.tasks.updateStatus(tenantId, id, user.userId, body.status);
  }
}
