import { Global, Module } from '@nestjs/common';
import { DatabaseController } from './database.controller.js';
import { DatabaseHealthService } from './database-health.service.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  controllers: [DatabaseController],
  providers: [PrismaService, DatabaseHealthService],
  exports: [PrismaService],
})
export class DatabaseModule { }
