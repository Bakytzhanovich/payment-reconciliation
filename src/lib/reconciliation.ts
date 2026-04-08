import { Invoice, Client } from '@prisma/client';

export interface ScoreResult {
  invoiceId: string;
  score: number;
  reasons: string[];
}

export function scoreTransaction(
  tx: { amount: number; currency: string; senderIin?: string | null; purposeText: string },
  invoices: (Invoice & { client: Client })[]
): ScoreResult[] {
  const results: ScoreResult[] = [];

  for (const inv of invoices) {
    let score = 0;
    const reasons: string[] = [];

    // 1. Amount match (+20)
    if (Math.abs(tx.amount - inv.amount) < 0.01 && tx.currency === inv.currency) {
      score += 20;
      reasons.push('Exact amount match');
    }

    // 2. IIN/BIN match (+30)
    if (tx.senderIin && (tx.senderIin === inv.client.iin || tx.senderIin === inv.client.bin)) {
      score += 30;
      reasons.push(`Sender identification match (${tx.senderIin})`);
    }

    // 3. Invoice reference match (+50) - Case insensitive search for INV-XXX etc
    if (tx.purposeText.toLowerCase().includes(inv.id.toLowerCase())) {
      score += 50;
      reasons.push(`Invoice ID ${inv.id} found in purpose text`);
    }

    if (score > 0) {
      results.push({ invoiceId: inv.id, score, reasons });
    }
  }

  // Sort by score descending
  return results.sort((a, b) => b.score - a.score);
}
