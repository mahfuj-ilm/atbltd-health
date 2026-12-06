import { Response } from 'express';
import { EpsController } from './eps.controller';
import { EpsService } from './eps.service';
import { Payment, PaymentStatus } from '../../entities/payment.entity';

describe('EpsController', () => {
  let controller: EpsController;
  let mockPaymentRepo: { findOne: jest.Mock; save: jest.Mock };
  let mockEpsService: Partial<EpsService>;
  let mockVerificationService: { activateMembership: jest.Mock };
  let mockRes: Partial<Response>;

  beforeEach(() => {
    mockPaymentRepo = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation(async (p) => p),
    };
    mockEpsService = {
      verifyTransaction: jest.fn(),
      getFrontendResultUrl: jest.fn(
        (params) => `https://stbltd.com/payment/result?${new URLSearchParams(params).toString()}`,
      ),
    };
    mockVerificationService = {
      activateMembership: jest.fn().mockResolvedValue(undefined),
    };
    mockRes = {
      redirect: jest.fn(),
    };
    controller = new EpsController(
      mockPaymentRepo as any,
      mockEpsService as EpsService,
      mockVerificationService as any,
    );
  });

  it('redirects to failed when transactionId is missing', async () => {
    await controller.handleCallback('success', '', '', mockRes as Response);
    expect(mockRes.redirect).toHaveBeenCalledWith(expect.stringContaining('status=failed'));
  });

  it('redirects to failed when payment is not found', async () => {
    mockPaymentRepo.findOne.mockResolvedValueOnce(null);
    await controller.handleCallback('success', 'EPS123', '', mockRes as Response);
    expect(mockRes.redirect).toHaveBeenCalledWith(expect.stringContaining('status=failed'));
  });

  it('marks payment rejected and redirects on cancel', async () => {
    const payment = { id: 'p-1', status: PaymentStatus.PENDING } as Payment;
    mockPaymentRepo.findOne.mockResolvedValueOnce(payment);

    await controller.handleCallback('cancel', 'EPS123', '', mockRes as Response);

    expect(payment.status).toBe(PaymentStatus.REJECTED);
    expect(mockPaymentRepo.save).toHaveBeenCalled();
    expect(mockRes.redirect).toHaveBeenCalledWith(expect.stringContaining('status=cancelled'));
  });

  it('verifies and auto-activates membership on Success', async () => {
    const payment = {
      id: 'p-1',
      status: PaymentStatus.PENDING,
      amount: 1000,
      user: { memberId: 'ATB-26-ME-01' },
    } as unknown as Payment;
    mockPaymentRepo.findOne.mockResolvedValueOnce(payment);
    (mockEpsService.verifyTransaction as jest.Mock).mockResolvedValueOnce({
      Status: 'Success',
      FinancialEntity: 'bKash',
    });

    await controller.handleCallback('success', 'EPS123', '', mockRes as Response);

    expect(payment.status).toBe(PaymentStatus.VERIFIED);
    expect(mockVerificationService.activateMembership).toHaveBeenCalledWith(payment, 'eps-gateway');
    expect(mockRes.redirect).toHaveBeenCalledWith(
      expect.stringContaining('status=success&memberId=ATB-26-ME-01'),
    );
  });

  it('marks payment rejected when verification status is not Success', async () => {
    const payment = { id: 'p-1', status: PaymentStatus.PENDING } as Payment;
    mockPaymentRepo.findOne.mockResolvedValueOnce(payment);
    (mockEpsService.verifyTransaction as jest.Mock).mockResolvedValueOnce({
      Status: 'Failed',
      ErrorMessage: 'Declined',
    });

    await controller.handleCallback('fail', 'EPS123', '', mockRes as Response);

    expect(payment.status).toBe(PaymentStatus.REJECTED);
    expect(mockRes.redirect).toHaveBeenCalledWith(expect.stringContaining('status=failed'));
  });

  it('redirects to failed when verifyTransaction throws', async () => {
    const payment = { id: 'p-1', status: PaymentStatus.PENDING } as Payment;
    mockPaymentRepo.findOne.mockResolvedValueOnce(payment);
    (mockEpsService.verifyTransaction as jest.Mock).mockRejectedValueOnce(new Error('Network'));

    await controller.handleCallback('success', 'EPS123', '', mockRes as Response);

    expect(mockRes.redirect).toHaveBeenCalledWith(expect.stringContaining('status=failed'));
  });
});
