import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const { transactionId, allocations, operatorId } = await req.json();

    if (!transactionId || !allocations || !Array.isArray(allocations)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const tx = await prisma.bankTransaction.findUnique({
      where: { id: transactionId },
    });

    if (!tx) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    // Check if idempotent call (already processed)
    if (tx.status === 'MATCHED') {
      const existingAllocations = await prisma.paymentAllocation.findMany({
        where: { transactionId },
      });
      if (existingAllocations.length > 0) {
        return NextResponse.json({ success: true, message: 'Already confirmed' });
      }
    }

    const totalAllocated = allocations.reduce((sum: number, a: any) => sum + parseFloat(a.amount), 0);

    // Validation: Total allocated cannot exceed transaction amount
    if (totalAllocated > tx.amount + 0.01) {
      return NextResponse.json({ 
        error: `Allocated amount (${totalAllocated}) exceeds transaction amount (${tx.amount})` 
      }, { status: 400 });
    }

    const result = await prisma.$transaction(async (p) => {
      // 1. Persist final allocations
      for (const alloc of allocations) {
        await p.paymentAllocation.create({
          data: {
            transactionId: transactionId,
            invoiceId: alloc.invoiceId,
            allocatedAmount: parseFloat(alloc.amount),
          },
        });

        // 2. Update invoice status based on total payments received
        const invoice = await p.invoice.findUnique({
          where: { id: alloc.invoiceId },
          include: { allocations: true },
        });

        if (invoice) {
          const previousTotal = invoice.allocations.reduce((sum, a) => sum + a.allocatedAmount, 0);
          const currentTotal = previousTotal + parseFloat(alloc.amount);
          const newStatus = currentTotal >= invoice.amount - 0.01 ? 'PAID' : 'PARTIAL';
          
          await p.invoice.update({
            where: { id: alloc.invoiceId },
            data: { status: newStatus },
          });
        }
      }

      // 3. Update transaction status
      await p.bankTransaction.update({
        where: { id: transactionId },
        data: { status: 'MATCHED' },
      });

      // 4. Write audit log entry
      await p.auditLog.create({
        data: {
          operatorId: operatorId || 'operator-1',
          action: 'RECONCILIATION_CONFIRMED',
          details: JSON.stringify({
            transactionId,
            allocations,
            totalAllocated,
            txAmount: tx.amount
          }),
        },
      });

      return { success: true };
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Confirmation API error:', error);
    return NextResponse.json({ error: 'Failed to confirm reconciliation', details: error.message }, { status: 500 });
  }
}
