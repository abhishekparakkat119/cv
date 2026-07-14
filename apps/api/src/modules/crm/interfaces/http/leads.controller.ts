import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { LEAD_STAGES, type LeadStage } from '@parakkat/domain';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { LeadsService } from '../../application/leads.service';

class CreateLeadDto {
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() source?: string;
  @IsOptional() @IsIn([...LEAD_STAGES]) stage?: LeadStage;
  @IsOptional() @Type(() => Number) @IsInt() score?: number;
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsUUID() locationId?: string;
  @IsOptional() @IsString() expectedValue?: string;
  @IsOptional() @IsString() nextFollowUpAt?: string;
}

class StageDto {
  @IsIn([...LEAD_STAGES]) stage!: LeadStage;
  @IsOptional() @IsString() lostReason?: string;
}

@ApiTags('CRM')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('crm/leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get('pipeline')
  @RequirePermissions('crm.lead.read')
  pipeline(@RequestTenantId() tenantId: string) {
    return this.leads.pipeline(tenantId);
  }

  @Get()
  @RequirePermissions('crm.lead.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('stage') stage?: LeadStage,
  ) {
    return this.leads.list(tenantId, stage);
  }

  @Post()
  @RequirePermissions('crm.lead.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateLeadDto,
  ) {
    return this.leads.create({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Patch(':id/stage')
  @RequirePermissions('crm.lead.write')
  updateStage(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() body: StageDto,
  ) {
    return this.leads.updateStage(
      tenantId,
      id,
      user.userId,
      body.stage,
      body.lostReason,
    );
  }
}
