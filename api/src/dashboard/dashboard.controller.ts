import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { ProductDto } from '../products/dto/product.dto';
import { DashboardService } from './dashboard.service';
import {
  SalesTrendQueryDto,
  SummaryQueryDto,
  TopProductsQueryDto,
} from './dto/dashboard-query.dto';
import {
  DashboardSummaryDto,
  SalesTrendPointDto,
  StatusCountDto,
  TopProductDto,
} from './dto/dashboard-response.dto';

/**
 * Sales dashboard of the logged-in seller. Every figure only covers the seller's own orders.
 */
@ApiTags('Seller dashboard')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Only sellers have a dashboard' })
@Roles(Role.SELLER)
@Controller('seller/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  /**
   * Revenue and order count for today, this week or this month, with the previous period.
   *
   * @param currentUser - Authenticated seller.
   * @param query - Period.
   * @returns The summary.
   */
  @Get('summary')
  @ApiOkResponse({ type: DashboardSummaryDto })
  getSummary(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() query: SummaryQueryDto,
  ): Promise<DashboardSummaryDto> {
    return this.dashboardService.getSummary(currentUser.id, query.period);
  }

  /**
   * Sales over time, for the trend chart.
   *
   * @param currentUser - Authenticated seller.
   * @param query - Range and granularity.
   * @returns One point per period.
   */
  @Get('sales-trend')
  @ApiOkResponse({ type: [SalesTrendPointDto] })
  @ApiBadRequestResponse({ description: 'Invalid range or granularity' })
  getSalesTrend(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() query: SalesTrendQueryDto,
  ): Promise<SalesTrendPointDto[]> {
    return this.dashboardService.getSalesTrend(currentUser.id, query);
  }

  /**
   * Best-selling products.
   *
   * @param currentUser - Authenticated seller.
   * @param query - Number of products.
   * @returns The ranking.
   */
  @Get('top-products')
  @ApiOkResponse({ type: [TopProductDto] })
  getTopProducts(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() query: TopProductsQueryDto,
  ): Promise<TopProductDto[]> {
    return this.dashboardService.getTopProducts(currentUser.id, query);
  }

  /**
   * Order count per status.
   *
   * @param currentUser - Authenticated seller.
   * @returns One entry per status.
   */
  @Get('status-breakdown')
  @ApiOkResponse({ type: [StatusCountDto] })
  getStatusBreakdown(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<StatusCountDto[]> {
    return this.dashboardService.getStatusBreakdown(currentUser.id);
  }

  /**
   * Inventory alerts: products below the low stock threshold.
   *
   * @param currentUser - Authenticated seller.
   * @returns The low stock products.
   */
  @Get('low-stock')
  @ApiOkResponse({ type: [ProductDto] })
  getLowStockProducts(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<ProductDto[]> {
    return this.dashboardService.getLowStockProducts(currentUser.id);
  }
}
