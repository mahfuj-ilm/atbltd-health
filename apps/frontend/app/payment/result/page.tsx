'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, XCircle, AlertTriangle, ArrowRight } from 'lucide-react';

function PaymentResultContent() {
  const searchParams = useSearchParams();
  const status = searchParams.get('status') || 'failed';
  const memberId = searchParams.get('memberId') || '';
  const transactionId = searchParams.get('transactionId') || '';
  const amount = searchParams.get('amount') || '1000';
  const method = searchParams.get('method') || 'EPS';
  const reason = searchParams.get('reason') || '';

  const isSuccess = status === 'success';
  const isCancelled = status === 'cancelled';

  return (
    <div className="min-h-screen bg-[#06152d] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl p-8 text-center space-y-5">
        {isSuccess ? (
          <>
            <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} />
            </div>
            <h1 className="text-2xl font-bold text-[#0A2A5E]">
              Payment Successful &amp; Membership Activated!
            </h1>
            <p className="text-gray-600 text-sm">
              Thank you for joining Sushtho Thaki BD Ltd. (STBL). Your membership is now active.
            </p>
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-left space-y-2 text-sm">
              {memberId && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Member ID:</span>
                  <span className="font-bold text-[#0A2A5E] font-mono">{memberId}</span>
                </div>
              )}
              {transactionId && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Transaction ID:</span>
                  <span className="font-mono text-gray-800 text-xs">{transactionId}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Amount Paid:</span>
                <span className="font-semibold text-gray-800">{amount} BDT</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Payment Method:</span>
                <span className="font-semibold text-gray-800">{method}</span>
              </div>
            </div>
            <Link
              href="/login"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0A2A5E] text-white font-semibold text-sm hover:bg-[#081f42] transition-colors"
            >
              Login to Member Portal <ArrowRight size={16} />
            </Link>
          </>
        ) : isCancelled ? (
          <>
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle size={36} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Payment Cancelled</h1>
            <p className="text-gray-600 text-sm">
              You cancelled the payment at EPS. No amount was charged.
            </p>
            <Link
              href="/"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0A2A5E] text-white font-semibold text-sm hover:bg-[#081f42] transition-colors"
            >
              Return to Home
            </Link>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <XCircle size={36} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Payment Failed</h1>
            <p className="text-gray-600 text-sm">
              {reason || 'Your payment could not be verified. Please try again.'}
            </p>
            {transactionId && (
              <p className="text-xs text-gray-400 font-mono">Ref: {transactionId}</p>
            )}
            <Link
              href="/"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0A2A5E] text-white font-semibold text-sm hover:bg-[#081f42] transition-colors"
            >
              Return to Home &amp; Try Again
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaymentResultPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#06152d] flex items-center justify-center text-white text-sm">
          Loading payment status...
        </div>
      }
    >
      <PaymentResultContent />
    </Suspense>
  );
}
