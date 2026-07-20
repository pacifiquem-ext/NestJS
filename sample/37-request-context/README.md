# Request context sample

Shows how a multi-tenant Nest app carries request-bound values (request id,
tenant id, user id) through the stack by **passing them as method arguments**
from the controller into services.

Guards, interceptors, and exception filters read the same values from the
HTTP request via `ExecutionContext` / `ArgumentsHost`.

## How it works

1. `RequestIdMiddleware` ensures every request has an `x-request-id` (client
   value or generated) and echoes it on the response.
2. The controller injects `@Req()`, builds a `RequestMeta` object, and passes
   it into `OrdersService`.
3. `OrdersService` forwards that meta into `AuditService` and uses `tenantId`
   for isolation — neither service injects `REQUEST` or becomes request-scoped.
4. `TenantGuard`, `LoggingInterceptor`, and `AllExceptionsFilter` read headers
   from the current HTTP request on the Nest context host.

```text
HTTP request
  → RequestIdMiddleware
  → TenantGuard / LoggingInterceptor
  → OrdersController (@Req() → RequestMeta)
      → OrdersService(meta, …)
          → AuditService(meta, …)
  → AllExceptionsFilter (on errors, from req headers)
```

## Project layout

```text
src/
  common/
    middleware/request-id.middleware.ts
    request-meta.ts              # RequestMeta + requestMetaFrom(req)
    filters/all-exceptions.filter.ts
    guards/tenant.guard.ts
    interceptors/logging.interceptor.ts
  orders/
    audit.service.ts             # record(meta, action, …)
    orders.service.ts            # findAll(meta), create(meta, dto), …
    orders.controller.ts         # extracts meta from @Req() and passes it down
  app.module.ts
  main.ts
e2e/
  request-context.e2e-spec.ts
```

## Installation

```bash
cd sample/37-request-context
npm install
```

## Running the app

```bash
# development
npm run start

# watch mode
npm run start:dev
```

App listens on `http://localhost:3000`.

### Try it

```bash
# Inspect request meta derived from headers
curl -s http://localhost:3000/orders/meta \
  -H 'x-tenant-id: tenant-a' \
  -H 'x-user-id: user-1' \
  -H 'x-request-id: demo-1'

# Create an order (meta is passed into service + audit)
curl -s -X POST http://localhost:3000/orders \
  -H 'content-type: application/json' \
  -H 'x-tenant-id: tenant-a' \
  -H 'x-user-id: user-1' \
  -H 'x-request-id: demo-2' \
  -d '{"name":"Widget","description":"A fine widget"}'

# List orders for the tenant
curl -s http://localhost:3000/orders \
  -H 'x-tenant-id: tenant-a' \
  -H 'x-request-id: demo-3'

# Error response includes request id from the HTTP request
curl -s http://localhost:3000/orders/boom \
  -H 'x-tenant-id: tenant-a' \
  -H 'x-request-id: demo-boom'
```

### Headers

| Header | Purpose |
| --- | --- |
| `x-request-id` | Correlation id (optional; generated if missing). Echoed on the response. |
| `x-tenant-id` | Required by `TenantGuard` for `/orders/*`. |
| `x-user-id` | Optional actor id used in create/audit. |

## Tests

```bash
npm run test:e2e
```

Coverage includes:

- Meta derived from headers (`GET /orders/meta`)
- Auto-generated request ids
- Guard rejection when tenant is missing
- Create/list with meta passed controller → service → audit
- Concurrent requests stay isolated by tenant / request id
- Exception filter includes `requestId` from the HTTP request

## License

MIT
