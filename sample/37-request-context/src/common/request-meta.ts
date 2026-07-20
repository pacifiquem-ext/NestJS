import { Request } from 'express';

/**
 * Request-bound values needed by deeper layers.
 * Built once at the controller boundary from the HTTP request.
 */
export interface RequestMeta {
  requestId: string;
  tenantId?: string;
  userId?: string;
}

/** Extract correlation / tenancy fields from an Express request. */
export function requestMetaFrom(req: Request): RequestMeta {
  return {
    requestId: String(req.header('x-request-id') ?? ''),
    tenantId: req.header('x-tenant-id') || undefined,
    userId: req.header('x-user-id') || undefined,
  };
}
