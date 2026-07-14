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
import { IsObject, IsOptional, IsString, MinLength } from 'class-validator';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../../../../shared/decorators/auth.decorators';
import { RequestTenantId } from '../../../../shared/decorators/tenant.decorator';
import { TenantGuard } from '../../../../shared/guards/tenant.guard';
import { PermissionGuard } from '../../../../shared/guards/permission.guard';
import { AutomationService } from '../../application/automation.service';
import type { WorkflowGraph } from '../../application/recipes';

class CreateWorkflowDto {
  @IsString() @MinLength(1) name!: string;
  @IsOptional() @IsString() description?: string;
  @IsString() @MinLength(1) triggerType!: string;
  @IsObject() graph!: WorkflowGraph;
  @IsOptional() @IsString() recipeCode?: string;
}

class InstallRecipeDto {
  @IsString() @MinLength(1) recipeCode!: string;
}

class TestRunDto {
  @IsOptional() @IsObject() payload?: Record<string, unknown>;
}

@ApiTags('Automation')
@ApiBearerAuth()
@ApiSecurity('tenant')
@UseGuards(TenantGuard, PermissionGuard)
@Controller('automation')
export class AutomationController {
  constructor(private readonly automation: AutomationService) {}

  @Get('templates')
  @RequirePermissions('automation.workflow.read')
  recipes() {
    return this.automation.listRecipes();
  }

  @Get('workflows')
  @RequirePermissions('automation.workflow.read')
  list(@RequestTenantId() tenantId: string) {
    return this.automation.listWorkflows(tenantId);
  }

  @Post('workflows')
  @RequirePermissions('automation.workflow.write')
  create(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: CreateWorkflowDto,
  ) {
    return this.automation.createWorkflow({
      tenantId,
      actorUserId: user.userId,
      ...body,
    });
  }

  @Post('workflows/install-recipe')
  @RequirePermissions('automation.workflow.write')
  install(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Body() body: InstallRecipeDto,
  ) {
    return this.automation.installRecipe({
      tenantId,
      actorUserId: user.userId,
      recipeCode: body.recipeCode,
    });
  }

  @Post('workflows/:id/publish')
  @RequirePermissions('automation.workflow.write')
  publish(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.automation.publish({
      tenantId,
      actorUserId: user.userId,
      workflowId: id,
    });
  }

  @Get('workflows/:id/runs')
  @RequirePermissions('automation.run.read')
  runs(
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.automation.listRuns(tenantId, id);
  }

  @Get('runs')
  @RequirePermissions('automation.run.read')
  allRuns(
    @RequestTenantId() tenantId: string,
    @Query('workflowId') workflowId?: string,
  ) {
    return this.automation.listRuns(tenantId, workflowId);
  }

  @Post('workflows/:id/test')
  @RequirePermissions('automation.run.write')
  test(
    @CurrentUser() user: AuthUser,
    @RequestTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() body: TestRunDto,
  ) {
    return this.automation.testRun({
      tenantId,
      actorUserId: user.userId,
      workflowId: id,
      payload: body.payload,
    });
  }
}
