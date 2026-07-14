import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { InvoicesService } from '../../application/invoices.service';

class InvoiceLineDto {
  @IsOptional() @IsString() sku?: string;
  @IsString() @MinLength(1) title!: string;
  @Type(() => Number) @IsInt() @Min(1) qty!: number;
  @IsString() unitPrice!: string; // paise as string for bigint safety
  @IsOptional() @IsString() discount?: string;
  @IsOptional() @IsString() tax?: string;
  @IsOptional() @IsString() barcode?: string;
}

class CreateInvoiceDto {
  @IsUUID() locationId!: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsUUID() salespersonId?: string;
  @IsOptional() @IsUUID() walkInId?: string;
  @IsOptional() @IsString() issuedAt?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineDto)
  lines!: InvoiceLineDto[];
}

@ApiTags('Retail')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('retail/invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  @RequirePermissions('retail.invoice.read')
  list(
    @RequestTenantId() tenantId: string,
    @Query('locationId') locationId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.invoices.list(tenantId, { locationId, from, to });
  }

  @Get(':id')
  @RequirePermissions('retail.invoice.read')
  get(@RequestTenantId() tenantId: string, @Param('id') id: string) {
    return this.invoices.get(tenantId, id);
  }

  @Post()
  @RequirePermissions('retail.invoice.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateInvoiceDto,
  ) {
    return this.invoices.create({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }
}
