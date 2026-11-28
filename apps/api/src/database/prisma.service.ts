import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService) {
    const connectionString =
      config.get<string>('DATABASE_URL') ??
      config.get<string>('SUPABASE_DATABASE_URL');

    if (!connectionString) {
      throw new Error('DATABASE_URL or SUPABASE_DATABASE_URL must be set');
    }

    super({ adapter: new PrismaPg({ connectionString }) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
