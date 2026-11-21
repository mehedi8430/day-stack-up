import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module.js';
import { PlannerController } from './planner.controller.js';
import { PlannerService } from './planner.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PlannerController],
  providers: [PlannerService],
  exports: [PlannerService],
})
export class PlannerModule {}
