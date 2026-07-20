import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';

/**
 * Requires an x-tenant-id header on the incoming request.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const tenantId = request.header('x-tenant-id');
    if (!tenantId) {
      throw new ForbiddenException(
        'Missing x-tenant-id header (tenant context required)',
      );
    }
    return true;
  }
}
