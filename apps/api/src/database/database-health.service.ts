import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

export type DatabaseHealth = {
  status: 'ok';
  database: 'up';
};

@Injectable()
export class DatabaseHealthService {
  constructor(private readonly prisma: PrismaService) { }

  async check(): Promise<DatabaseHealth> {
    await this.prisma.$queryRaw<Array<{ one: number }>>`SELECT 1 AS one`;

    return { status: 'ok', database: 'up' };
  }
}
