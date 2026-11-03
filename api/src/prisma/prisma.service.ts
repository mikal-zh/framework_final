import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Single Prisma client shared by the whole application through dependency injection.
 * It opens the database connection when the module starts and closes it on shutdown.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  /**
   * Connects to the database as soon as the Nest module is initialised.
   */
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  /**
   * Closes the database connection when the application shuts down.
   */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
