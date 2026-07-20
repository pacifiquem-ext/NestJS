import { Injectable, Logger } from '@nestjs/common';
import { RequestMeta } from '../common/request-meta';

export interface AuditEntry {
  requestId: string;
  tenantId?: string;
  userId?: string;
  action: string;
  payload?: unknown;
  at: string;
}

/**
 * Audit logger. Callers must pass request metadata — this service has no
 * access to the current HTTP request on its own.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  readonly entries: AuditEntry[] = [];

  record(meta: RequestMeta, action: string, payload?: unknown): AuditEntry {
    const entry: AuditEntry = {
      requestId: meta.requestId,
      tenantId: meta.tenantId,
      userId: meta.userId,
      action,
      payload,
      at: new Date().toISOString(),
    };
    this.entries.push(entry);
    this.logger.log(
      `audit action=${action} requestId=${entry.requestId} tenant=${entry.tenantId ?? '-'} user=${entry.userId ?? '-'}`,
    );
    return entry;
  }

  clear(): void {
    this.entries.length = 0;
  }
}
