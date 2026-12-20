import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  /** Opens the database connection when the module starts. */
  async onModuleInit() {
    await this.$connect();
  }
}
