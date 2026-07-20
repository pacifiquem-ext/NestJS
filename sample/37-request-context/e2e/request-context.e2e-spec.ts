import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuditService } from '../src/orders/audit.service';
import { OrdersService } from '../src/orders/orders.service';

describe('Orders request plumbing (e2e)', () => {
  let app: INestApplication;
  let ordersService: OrdersService;
  let auditService: AuditService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    ordersService = app.get(OrdersService);
    auditService = app.get(AuditService);
  });

  beforeEach(() => {
    ordersService.clear();
    auditService.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  const tenantHeaders = (overrides: Record<string, string> = {}) => ({
    'x-tenant-id': 'tenant-a',
    'x-user-id': 'user-1',
    'x-request-id': 'req-fixed-1',
    ...overrides,
  });

  it('returns request meta derived from headers', () => {
    return request(app.getHttpServer())
      .get('/orders/meta')
      .set(tenantHeaders())
      .expect(200)
      .expect({
        requestId: 'req-fixed-1',
        tenantId: 'tenant-a',
        userId: 'user-1',
      });
  });

  it('generates a request id when x-request-id is omitted', async () => {
    const res = await request(app.getHttpServer())
      .get('/orders/meta')
      .set({
        'x-tenant-id': 'tenant-a',
        'x-user-id': 'user-1',
      })
      .expect(200);

    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
    expect(res.body.tenantId).toBe('tenant-a');
  });

  it('rejects requests without a tenant id', () => {
    return request(app.getHttpServer())
      .get('/orders')
      .set({ 'x-request-id': 'req-no-tenant' })
      .expect(403)
      .expect(res => {
        expect(res.body.requestId).toBe('req-no-tenant');
        expect(res.body.message).toMatch(/x-tenant-id/i);
      });
  });

  it('passes request meta through controller → service → audit', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/orders')
      .set(tenantHeaders({ 'x-request-id': 'req-create-1' }))
      .send({ name: 'Widget', description: 'A fine widget' })
      .expect(201);

    expect(createRes.body.order).toMatchObject({
      id: 1,
      name: 'Widget',
      tenantId: 'tenant-a',
      createdBy: 'user-1',
      requestId: 'req-create-1',
    });
    expect(createRes.body.meta).toMatchObject({
      requestId: 'req-create-1',
      tenantId: 'tenant-a',
      userId: 'user-1',
    });

    const listRes = await request(app.getHttpServer())
      .get('/orders')
      .set(tenantHeaders({ 'x-request-id': 'req-list-1' }))
      .expect(200);

    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].name).toBe('Widget');
    expect(listRes.body[0].requestId).toBe('req-list-1');

    expect(auditService.entries.map(e => e.action)).toEqual(
      expect.arrayContaining(['orders.create', 'orders.findAll']),
    );
    expect(
      auditService.entries.find(e => e.action === 'orders.create')?.requestId,
    ).toBe('req-create-1');
  });

  it('keeps concurrent requests isolated by request meta', async () => {
    const server = app.getHttpServer();

    const [a, b] = await Promise.all([
      request(server)
        .get('/orders/meta')
        .set(
          tenantHeaders({
            'x-request-id': 'parallel-a',
            'x-tenant-id': 'tenant-a',
            'x-user-id': 'user-a',
          }),
        ),
      request(server)
        .get('/orders/meta')
        .set(
          tenantHeaders({
            'x-request-id': 'parallel-b',
            'x-tenant-id': 'tenant-b',
            'x-user-id': 'user-b',
          }),
        ),
    ]);

    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body).toEqual({
      requestId: 'parallel-a',
      tenantId: 'tenant-a',
      userId: 'user-a',
    });
    expect(b.body).toEqual({
      requestId: 'parallel-b',
      tenantId: 'tenant-b',
      userId: 'user-b',
    });
  });

  it('keeps tenant data isolated when creating orders concurrently', async () => {
    const server = app.getHttpServer();

    await Promise.all([
      request(server)
        .post('/orders')
        .set(
          tenantHeaders({
            'x-request-id': 'create-a',
            'x-tenant-id': 'tenant-a',
            'x-user-id': 'user-a',
          }),
        )
        .send({ name: 'Order A' }),
      request(server)
        .post('/orders')
        .set(
          tenantHeaders({
            'x-request-id': 'create-b',
            'x-tenant-id': 'tenant-b',
            'x-user-id': 'user-b',
          }),
        )
        .send({ name: 'Order B' }),
    ]);

    const listA = await request(server)
      .get('/orders')
      .set(
        tenantHeaders({ 'x-tenant-id': 'tenant-a', 'x-request-id': 'list-a' }),
      )
      .expect(200);

    const listB = await request(server)
      .get('/orders')
      .set(
        tenantHeaders({ 'x-tenant-id': 'tenant-b', 'x-request-id': 'list-b' }),
      )
      .expect(200);

    expect(listA.body.map((o: { name: string }) => o.name)).toEqual([
      'Order A',
    ]);
    expect(listB.body.map((o: { name: string }) => o.name)).toEqual([
      'Order B',
    ]);
  });

  it('includes request id from the HTTP request in the exception filter', async () => {
    const res = await request(app.getHttpServer())
      .get('/orders/boom')
      .set(tenantHeaders({ 'x-request-id': 'req-boom-1' }))
      .expect(500);

    expect(res.body).toMatchObject({
      statusCode: 500,
      requestId: 'req-boom-1',
      tenantId: 'tenant-a',
      message: 'Intentional failure for request-context demo',
    });
  });

  it('returns not found with request id when order is missing for tenant', async () => {
    const res = await request(app.getHttpServer())
      .get('/orders/99')
      .set(tenantHeaders({ 'x-request-id': 'req-missing-1' }))
      .expect(404);

    expect(res.body.requestId).toBe('req-missing-1');
    expect(res.body.statusCode).toBe(404);
  });
});
