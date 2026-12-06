import { Controller, Get, Logger, Query, Res } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { Payment, PaymentStatus } from '../../entities/payment.entity';
import { PaymentVerificationService } from '../admin/payment-verification.service';
import { EpsService } from './eps.service';

@Controller('payments/eps')
export class EpsController {
  private readonly logger = new Logger(EpsController.name);

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    private readonly epsService: EpsService,
    private readonly paymentVerificationService: PaymentVerificationService,
  ) {}

  @Public()
  @Get('callback')
  async handleCallback(
    @Query('outcome') outcome: string,
    @Query('merchantTransactionId') merchantTransactionId: string,
    @Query('MerchantTransactionId') epsMerchantTxId: string,
    @Res() res: Response,
  ) {
    const txId = merchantTransactionId || epsMerchantTxId;

    if (!txId) {
      return res.redirect(
        this.epsService.getFrontendResultUrl({
          status: 'failed',
          reason: 'Missing transaction reference',
        }),
      );
    }

    const payment = await this.paymentRepository.findOne({
      where: { merchantTransactionId: txId },
      relations: ['user'],
    });

    if (!payment) {
      return res.redirect(
        this.epsService.getFrontendResultUrl({
          status: 'failed',
          reason: 'Payment record not found',
        }),
      );
    }

    if (outcome === 'cancel') {
      if (payment.status === PaymentStatus.PENDING) {
        payment.status = PaymentStatus.REJECTED;
        payment.rejectionReason = 'Cancelled by user at EPS gateway';
        await this.paymentRepository.save(payment);
      }
      return res.redirect(
        this.epsService.getFrontendResultUrl({
          status: 'cancelled',
          transactionId: txId,
        }),
      );
    }

    try {
      const verification = await this.epsService.verifyTransaction(txId);
      const isSuccess = String(verification.Status || '').toLowerCase() === 'success';

      payment.gatewayResponse = verification;
      if (verification.FinancialEntity) {
        payment.financialEntity = String(verification.FinancialEntity);
      }

      if (isSuccess) {
        if (payment.status !== PaymentStatus.VERIFIED) {
          payment.status = PaymentStatus.VERIFIED;
          payment.transactionId = txId;
          payment.verifiedBy = 'eps-gateway';
          payment.verifiedAt = new Date();
          await this.paymentRepository.save(payment);

          await this.paymentVerificationService.activateMembership(payment, 'eps-gateway');
        }

        return res.redirect(
          this.epsService.getFrontendResultUrl({
            status: 'success',
            memberId: payment.user?.memberId || '',
            transactionId: txId,
            amount: String(payment.amount),
            method: payment.financialEntity || 'EPS',
          }),
        );
      }

      if (payment.status === PaymentStatus.PENDING) {
        payment.status = PaymentStatus.REJECTED;
        payment.rejectionReason =
          String(verification.ErrorMessage || '') || 'EPS verification failed';
        await this.paymentRepository.save(payment);
      }

      return res.redirect(
        this.epsService.getFrontendResultUrl({
          status: 'failed',
          transactionId: txId,
          reason: String(verification.ErrorMessage || 'Payment was not completed'),
        }),
      );
    } catch (error) {
      this.logger.error(
        `EPS callback verification error for ${txId}: ${error instanceof Error ? error.message : error}`,
      );
      return res.redirect(
        this.epsService.getFrontendResultUrl({
          status: 'failed',
          transactionId: txId,
          reason: 'Verification error',
        }),
      );
    }
  }
}
