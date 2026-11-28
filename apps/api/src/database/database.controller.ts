import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  DatabaseHealthService,
  type DatabaseHealth,
} from './database-health.service.js';

@Controller('health')
export class DatabaseController {
  private readonly logger = new Logger(DatabaseController.name);

  constructor(private readonly databaseHealth: DatabaseHealthService) { }

  @Get('database')
  async checkDatabase(): Promise<DatabaseHealth> {
    try {
      return await this.databaseHealth.check();
    } catch (error) {
      this.logger.error(error);
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
      });
    }
  }
}
