import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { AppointmentsService } from '../../application/appointments.service';

class CreateAppointmentDto {
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsUUID() leadId?: string;
  @IsOptional() @IsUUID() locationId?: string;
  @IsString() startsAt!: string;
  @IsString() endsAt!: string;
  @IsOptional() @IsString() channel?: string;
  @IsOptional() @IsString() notes?: string;
}

class AppointmentStatusDto {
  @IsIn(['scheduled', 'completed', 'no_show', 'cancelled'])
  status!: 'scheduled' | 'completed' | 'no_show' | 'cancelled';
}

@ApiTags('CRM')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('crm/appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  @RequirePermissions('crm.appointment.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.appointments.list(tenantId, from, to);
  }

  @Post()
  @RequirePermissions('crm.appointment.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateAppointmentDto,
  ) {
    return this.appointments.create({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('crm.appointment.write')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() body: AppointmentStatusDto,
  ) {
    return this.appointments.updateStatus(
      tenantId,
      id,
      user.userId,
      body.status,
    );
  }
}
