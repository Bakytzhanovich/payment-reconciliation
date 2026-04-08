import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const transactions = await prisma.bankTransaction.findMany({
      orderBy: { date: 'desc' },
      include: { allocations: true },
    });
    
    return NextResponse.json(transactions);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
