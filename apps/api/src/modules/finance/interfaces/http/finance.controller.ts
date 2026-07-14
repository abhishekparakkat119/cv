import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { FinanceService } from '../../application/finance.service';

class CreateExpenseDto {
  @IsString() @MinLength(1) category!: string;
  @IsString() amount!: string;
  @IsOptional() @IsString() incurredAt?: string;
  @IsOptional() @IsString() vendorName?: string;
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('Finance')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('summary')
  @RequirePermissions('finance.report.read')
  summary(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.finance.summary(tenantId, from, to);
  }

  @Get('ledger')
  @RequirePermissions('finance.ledger.read')
  ledger(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('accountCode') accountCode?: string,
  ) {
    return this.finance.listLedger(tenantId, { from, to, accountCode });
  }

  @Get('expenses')
  @RequirePermissions('finance.expense.read')
  expenses(@RequestTenantId() tenantId: string) {
    return this.finance.listExpenses(tenantId);
  }

  @Post('expenses')
  @RequirePermissions('finance.expense.write')
  createExpense(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateExpenseDto,
  ) {
    return this.finance.createExpense({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Get('cashflow')
  @RequirePermissions('finance.report.read')
  cashflow(@RequestTenantId() tenantId: string) {
    return this.finance.cashflow(tenantId);
  }

  @Get('tax-reports')
  @RequirePermissions('finance.report.read')
  tax(
    @RequestTenantId() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.finance.taxReportStub(tenantId, from, to);
  }
}
