import { InternalServerErrorException } from '@nestjs/common';
import { EpsService } from './eps.service';

describe('EpsService', () => {
  let service: EpsService;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      EPS_BASE_URL: 'https://sandboxpgapi.eps.com.bd',
      EPS_MERCHANT_ID: 'merchant-123',
      EPS_STORE_ID: 'store-123',
      EPS_USERNAME: 'eps@example.com',
      EPS_PASSWORD: 'secret',
      EPS_HASH_KEY: 'test-hash-key',
      BACKEND_URL: 'https://api.atbltd.health',
      FRONTEND_URL: 'https://stbltd.com',
    };
    service = new EpsService();
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  it('reports configured when all EPS env vars are set', () => {
    expect(service.isConfigured()).toBe(true);
  });

  it('reports not configured when EPS env vars are missing', () => {
    process.env.EPS_MERCHANT_ID = '';
    expect(service.isConfigured()).toBe(false);
  });

  it('computes HMAC-SHA512 base64 hash', () => {
    const hash = service.computeHash('test-data');
    expect(typeof hash).toBe('string');
    expect(hash.length).toBeGreaterThan(20);
  });

  it('builds frontend result URL with query params', () => {
    const url = service.getFrontendResultUrl({ status: 'success', memberId: 'ATB-26-ME-01' });
    expect(url).toBe('https://stbltd.com/payment/result?status=success&memberId=ATB-26-ME-01');
  });

  it('throws if initializePayment is called when not configured', async () => {
    process.env.EPS_HASH_KEY = '';
    await expect(
      service.initializePayment({
        merchantTransactionId: 'EPS1234567890',
        customerOrderId: 'ATB-26-ME-01',
        totalAmount: 1000,
        customerName: 'Test User',
        customerPhone: '01711111111',
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('initializes payment after fetching token', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          token: 'eps-jwt-token',
          expireDate: new Date(Date.now() + 600_000).toISOString(),
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          TransactionId: 'eps-tx-1',
          RedirectURL: 'https://pg.eps.com.bd/PG?data=eps-tx-1',
        }),
      });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await service.initializePayment({
      merchantTransactionId: 'EPS1234567890',
      customerOrderId: 'ATB-26-ME-01',
      totalAmount: 1000,
      customerName: 'Test User',
      customerPhone: '01711111111',
      customerEmail: 'test@example.com',
      customerAddress: 'Dhaka',
    });

    expect(result).toEqual({
      transactionId: 'eps-tx-1',
      redirectUrl: 'https://pg.eps.com.bd/PG?data=eps-tx-1',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws when GetToken fails', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      statusText: 'Unauthorized',
      json: async () => ({ errorMessage: 'Invalid credentials' }),
    }) as unknown as typeof fetch;

    await expect(service.verifyTransaction('EPS1234567890')).rejects.toThrow(
      InternalServerErrorException,
    );
  });

  it('throws when InitializeEPS fails', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ token: 'eps-jwt-token' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({ ErrorMessage: 'Invalid storeId' }),
      }) as unknown as typeof fetch;

    await expect(
      service.initializePayment({
        merchantTransactionId: 'EPS1234567890',
        customerOrderId: 'ATB-26-ME-01',
        totalAmount: 1000,
        customerName: 'Test User',
        customerPhone: '01711111111',
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('verifies transaction status', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ token: 'eps-jwt-token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          MerchantTransactionId: 'EPS1234567890',
          Status: 'Success',
          FinancialEntity: 'bKash',
        }),
      }) as unknown as typeof fetch;

    const status = await service.verifyTransaction('EPS1234567890');
    expect(status.Status).toBe('Success');
    expect(status.FinancialEntity).toBe('bKash');
  });

  it('throws when CheckMerchantTransactionStatus returns non-ok', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ token: 'eps-jwt-token' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
      }) as unknown as typeof fetch;

    await expect(service.verifyTransaction('EPS1234567890')).rejects.toThrow(
      InternalServerErrorException,
    );
  });
});
