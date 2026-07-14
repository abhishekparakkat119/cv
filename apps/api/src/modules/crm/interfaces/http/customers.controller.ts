import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { CustomersService } from '../../application/customers.service';
import { CommunicationsService } from '../../application/communications.service';

class CreateCustomerDto {
  @IsOptional() @IsString() firstName?: string;
  @IsOptional() @IsString() lastName?: string;
  @IsOptional() @IsString() mobile?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsObject() address?: Record<string, unknown>;
  @IsOptional() @IsUUID() salespersonId?: string;
  @IsOptional() @IsUUID() executiveId?: string;
  @IsOptional() @IsUUID() locationId?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() consentWhatsapp?: boolean;
  @IsOptional() @IsBoolean() consentSms?: boolean;
  @IsOptional() @IsBoolean() consentEmail?: boolean;
  @IsOptional() @IsBoolean() consentCall?: boolean;
}

class CommunicationDto {
  @IsString() channel!: 'whatsapp' | 'call' | 'email' | 'chat' | 'note' | 'sms';
  @IsString() direction!: 'inbound' | 'outbound' | 'internal';
  @IsOptional() @IsString() subject?: string;
  @IsOptional() @IsString() body?: string;
  @IsOptional() @IsString() occurredAt?: string;
}

@ApiTags('CRM')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('crm/customers')
export class CustomersController {
  constructor(
    private readonly customers: CustomersService,
    private readonly communications: CommunicationsService,
  ) {}

  @Get()
  @RequirePermissions('crm.customer.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('q') q?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.customers.list(tenantId, {
      q,
      cursor,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post()
  @RequirePermissions('crm.customer.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateCustomerDto,
  ) {
    return this.customers.create({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Get(':id')
  @RequirePermissions('crm.customer.read')
  get(@RequestTenantId() tenantId: string, @Param('id') id: string) {
    return this.customers.get(tenantId, id);
  }

  @Get(':id/timeline')
  @RequirePermissions('crm.customer.read')
  timeline(@RequestTenantId() tenantId: string, @Param('id') id: string) {
    return this.customers.timeline(tenantId, id);
  }

  @Patch(':id')
  @RequirePermissions('crm.customer.write')
  update(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() body: CreateCustomerDto,
  ) {
    return this.customers.update(tenantId, id, user.userId, body);
  }

  @Delete(':id')
  @RequirePermissions('crm.customer.write')
  remove(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.customers.softDelete(tenantId, id, user.userId);
  }

  @Post(':id/communications')
  @RequirePermissions('crm.customer.write')
  addCommunication(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() body: CommunicationDto,
  ) {
    return this.communications.create({
      tenantId,
      actorUserId: user.userId,
      customerId: id,
      ...body,
    });
  }
}
