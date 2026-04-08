import { NextRequest, NextResponse } from 'next/server';
import Papa from 'papaparse';
import { prisma } from '@/lib/prisma';
import { scoreTransaction } from '@/lib/reconciliation';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const csvText = await file.text();
    const { data, errors } = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
    });

    if (errors.length > 0) {
      return NextResponse.json({ error: 'Failed to parse CSV', details: errors }, { status: 400 });
    }

    const results = {
      imported: 0,
      skipped: 0,
      errors: 0,
    };

    // Get all pending/partial invoices for scoring
    const invoices = await prisma.invoice.findMany({
      where: { status: { in: ['PENDING', 'PARTIAL'] } },
      include: { client: true },
    });

    for (const row of data as any[]) {
      const { tx_id, date, amount, currency, sender_name, sender_iin, purpose_text } = row;

      // Basic validation
      if (!tx_id || !amount || !currency) {
        console.warn('Skipping invalid row:', row);
        results.errors++;
        continue;
      }

      // Idempotency check: avoid duplicates
      const existing = await prisma.bankTransaction.findUnique({
        where: { id: tx_id },
      });

      if (existing) {
        results.skipped++;
        continue;
      }

      const txAmount = parseFloat(amount);
      
      // Automatic reconciliation logic
      const candidates = scoreTransaction(
        { 
          amount: txAmount, 
          currency, 
          senderIin: sender_iin, 
          purposeText: purpose_text || '' 
        },
        invoices
      );

      // Determine initial status based on scores
      let status = 'UNMATCHED';
      if (candidates.length > 0) {
        if (candidates[0].score >= 80) {
          status = 'MATCHED';
        } else if (candidates[0].score >= 30) {
          status = 'NEEDS_REVIEW';
        }
      }

      await prisma.bankTransaction.create({
        data: {
          id: tx_id,
          date: new Date(date),
          amount: txAmount,
          currency,
          senderName: sender_name || 'Unknown',
          senderIin: sender_iin,
          purposeText: purpose_text || '',
          status,
          candidateMatches: JSON.stringify(candidates),
        },
      });

      results.imported++;
    }

    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'Internal server error', details: error.message }, { status: 500 });
  }
}
