import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const invoices = await prisma.invoice.findMany({
      where: { status: { in: ['PENDING', 'PARTIAL'] } },
      include: { client: true },
    });
    
    return NextResponse.json(invoices);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
