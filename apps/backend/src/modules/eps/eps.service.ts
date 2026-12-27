import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

export interface EpsInitializeInput {
  merchantTransactionId: string;
  customerOrderId: string;
  totalAmount: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  ipAddress?: string;
}

export interface EpsInitializeResult {
  transactionId: string;
  redirectUrl: string;
}

export interface EpsTransactionStatus {
  MerchantTransactionId?: string;
  Status?: string;
  TotalAmount?: string;
  TransactionDate?: string;
  FinancialEntity?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
  [key: string]: unknown;
}

@Injectable()
export class EpsService {
  private readonly logger = new Logger(EpsService.name);
  private cachedToken: string | null = null;
  private tokenExpiresAt = 0;

  private getConfig() {
    const baseUrl = (process.env.EPS_BASE_URL || 'https://pgapi.eps.com.bd').replace(/\/+$/, '');
    const merchantId = process.env.EPS_MERCHANT_ID || '';
    const storeId = process.env.EPS_STORE_ID || '';
    const userName = process.env.EPS_USERNAME || '';
    const password = process.env.EPS_PASSWORD || '';
    const hashKey = process.env.EPS_HASH_KEY || '';
    const backendUrl = (process.env.BACKEND_URL || 'https://stbltd.com').replace(/\/+$/, '');
    const frontendUrl = (process.env.FRONTEND_URL || 'https://stbltd.com').replace(/\/+$/, '');

    return {
      baseUrl,
      merchantId,
      storeId,
      userName,
      password,
      hashKey,
      backendUrl,
      frontendUrl,
    };
  }

  isConfigured(): boolean {
    const cfg = this.getConfig();
    return Boolean(cfg.merchantId && cfg.storeId && cfg.userName && cfg.password && cfg.hashKey);
  }

  computeHash(data: string): string {
    const { hashKey } = this.getConfig();
    return crypto.createHmac('sha512', Buffer.from(hashKey, 'utf8')).update(data).digest('base64');
  }

  private async parseResponseJson<T>(res: globalThis.Response): Promise<{
    data: T | null;
    rawText: string;
  }> {
    if (typeof res.text === 'function') {
      const rawText = await res.text();
      try {
        return { data: JSON.parse(rawText) as T, rawText };
      } catch {
        return { data: null, rawText };
      }
    }
    const data = (await res.json()) as T;
    return { data, rawText: '' };
  }

  private async getToken(): Promise<string> {
    if (this.cachedToken && Date.now() < this.tokenExpiresAt - 60_000) {
      return this.cachedToken;
    }

    const { baseUrl, userName, password } = this.getConfig();
    const res = await fetch(`${baseUrl}/v1/Auth/GetToken`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hash': this.computeHash(userName),
      },
      body: JSON.stringify({ userName, password }),
    });

    const { data, rawText } = await this.parseResponseJson<{
      token?: string;
      expireDate?: string;
      errorMessage?: string;
    }>(res);

    if (!res.ok || !data?.token) {
      this.logger.error(`EPS GetToken failed: ${data?.errorMessage || rawText || res.statusText}`);
      throw new InternalServerErrorException('Payment gateway authentication failed');
    }

    this.cachedToken = data.token;
    const parsedExp = data.expireDate ? Date.parse(data.expireDate) : NaN;
    this.tokenExpiresAt = Number.isNaN(parsedExp) ? Date.now() + 15 * 60_000 : parsedExp;
    return data.token;
  }

  async initializePayment(input: EpsInitializeInput): Promise<EpsInitializeResult> {
    if (!this.isConfigured()) {
      throw new InternalServerErrorException('EPS payment gateway is not configured');
    }

    const cfg = this.getConfig();
    const token = await this.getToken();
    const rawCallbackOrigin = process.env.EPS_CALLBACK_BASE_URL || cfg.frontendUrl;
    const callbackOrigin = rawCallbackOrigin.replace(/\/+$/, '');
    const callbackBase = `${callbackOrigin}/api/payments/eps/callback`;
    const address = input.customerAddress?.trim() || 'Dhaka, Bangladesh';
    const email = input.customerEmail?.trim() || 'member@stbltd.com';

    const payload = {
      merchantId: cfg.merchantId,
      storeId: cfg.storeId,
      CustomerOrderId: input.customerOrderId,
      merchantTransactionId: input.merchantTransactionId,
      transactionTypeId: 1,
      financialEntityId: 0,
      transitionStatusId: 0,
      totalAmount: input.totalAmount,
      ipAddress: input.ipAddress || '127.0.0.1',
      version: '1',
      successUrl: `${callbackBase}?outcome=success&merchantTransactionId=${encodeURIComponent(input.merchantTransactionId)}`,
      failUrl: `${callbackBase}?outcome=fail&merchantTransactionId=${encodeURIComponent(input.merchantTransactionId)}`,
      cancelUrl: `${callbackBase}?outcome=cancel&merchantTransactionId=${encodeURIComponent(input.merchantTransactionId)}`,
      customerName: input.customerName,
      customerEmail: email,
      customerAddress: address,
      customerAddress2: address,
      customerCity: 'Dhaka',
      customerState: 'Dhaka',
      customerPostcode: '1200',
      customerCountry: 'BD',
      customerPhone: input.customerPhone,
      shipmentName: input.customerName,
      shipmentAddress: address,
      shipmentAddress2: address,
      shipmentCity: 'Dhaka',
      shipmentState: 'Dhaka',
      shipmentPostcode: '1200',
      shipmentCountry: 'BD',
      valueA: input.customerOrderId,
      valueB: '',
      valueC: '',
      valueD: '',
      shippingMethod: 'NO',
      noOfItem: '1',
      productName: 'STBL Annual Membership',
      productProfile: 'general',
      productCategory: 'Health',
      ProductList: [
        {
          ProductName: 'STBL Annual Membership',
          NoOfItem: '1',
          ProductProfile: 'general',
          ProductCategory: 'Health',
          ProductPrice: String(input.totalAmount),
        },
      ],
    };

    const res = await fetch(`${cfg.baseUrl}/v1/EPSEngine/InitializeEPS`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-hash': this.computeHash(input.merchantTransactionId),
      },
      body: JSON.stringify(payload),
    });

    const { data, rawText } = await this.parseResponseJson<{
      TransactionId?: string;
      RedirectURL?: string;
      ErrorMessage?: string;
    }>(res);

    if (!res.ok || !data?.RedirectURL) {
      const errMsg = data?.ErrorMessage || rawText || res.statusText;
      this.logger.error(`EPS InitializeEPS failed: ${errMsg}`);
      throw new InternalServerErrorException(errMsg || 'Failed to initialize EPS payment');
    }

    return {
      transactionId: data.TransactionId || '',
      redirectUrl: data.RedirectURL,
    };
  }

  async verifyTransaction(merchantTransactionId: string): Promise<EpsTransactionStatus> {
    const cfg = this.getConfig();
    const token = await this.getToken();

    const url = `${cfg.baseUrl}/v1/EPSEngine/CheckMerchantTransactionStatus?merchantTransactionId=${encodeURIComponent(merchantTransactionId)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-hash': this.computeHash(merchantTransactionId),
      },
    });

    if (!res.ok) {
      this.logger.error(`EPS verify failed for ${merchantTransactionId}: HTTP ${res.status}`);
      throw new InternalServerErrorException('Failed to verify EPS transaction status');
    }

    return (await res.json()) as EpsTransactionStatus;
  }

  getFrontendResultUrl(params: Record<string, string>): string {
    const { frontendUrl } = this.getConfig();
    const qs = new URLSearchParams(params).toString();
    return `${frontendUrl}/payment/result?${qs}`;
  }
}
