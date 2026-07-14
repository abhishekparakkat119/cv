import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { CustomersService } from './application/customers.service';
import { LeadsService } from './application/leads.service';
import { TasksService } from './application/tasks.service';
import { AppointmentsService } from './application/appointments.service';
import { CommunicationsService } from './application/communications.service';
import { StoreVisitsService } from './application/store-visits.service';
import { CustomerSearchService } from './infrastructure/customer-search.service';
import { CustomersController } from './interfaces/http/customers.controller';
import { LeadsController } from './interfaces/http/leads.controller';
import { TasksController } from './interfaces/http/tasks.controller';
import { AppointmentsController } from './interfaces/http/appointments.controller';
import { StoreVisitsController } from './interfaces/http/store-visits.controller';

@Module({
  imports: [AuditModule],
  controllers: [
    CustomersController,
    LeadsController,
    TasksController,
    AppointmentsController,
    StoreVisitsController,
  ],
  providers: [
    CustomerSearchService,
    CustomersService,
    LeadsService,
    TasksService,
    AppointmentsService,
    CommunicationsService,
    StoreVisitsService,
  ],
  exports: [CustomersService, LeadsService],
})
export class CrmModule {}
