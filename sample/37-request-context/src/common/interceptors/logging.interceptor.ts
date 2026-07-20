import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable, tap } from 'rxjs';

/**
 * Logs request start/end using headers from the HTTP request.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const requestId = request.header('x-request-id') ?? 'unavailable';
    const tenantId = request.header('x-tenant-id') ?? '-';
    const userId = request.header('x-user-id') ?? '-';
    const started = Date.now();

    this.logger.log(
      `[${requestId}] → ${request.method} ${request.url} tenant=${tenantId} user=${userId}`,
    );

    return next.handle().pipe(
      tap(() => {
        const elapsed = Date.now() - started;
        this.logger.log(`[${requestId}] ← completed in ${elapsed}ms`);
      }),
    );
  }
}
