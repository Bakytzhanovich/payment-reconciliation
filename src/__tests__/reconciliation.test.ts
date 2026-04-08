import { scoreTransaction } from '../lib/reconciliation';
import { Invoice, Client } from '@prisma/client';

describe('Reconciliation Engine', () => {
  const mockClient: Client = {
    id: 'client-1',
    name: 'Test Client',
    iin: '123456789',
    bin: '987654321',
  };

  const mockInvoices: (Invoice & { client: Client })[] = [
    {
      id: 'INV-101',
      clientId: 'client-1',
      client: mockClient,
      amount: 1000.0,
      currency: 'USD',
      dueDate: new Date(),
      status: 'PENDING',
      createdAt: new Date(),
    },
    {
      id: 'INV-202',
      clientId: 'client-1',
      client: mockClient,
      amount: 500.0,
      currency: 'USD',
      dueDate: new Date(),
      status: 'PENDING',
      createdAt: new Date(),
    },
  ];

  it('should give +50 for Invoice ID in purpose text', () => {
    const tx = { amount: 100, currency: 'USD', purposeText: 'Payment for INV-101' };
    const results = scoreTransaction(tx, mockInvoices);
    expect(results[0].invoiceId).toBe('INV-101');
    expect(results[0].score).toBe(50);
  });

  it('should give +30 for IIN match', () => {
    const tx = { amount: 100, currency: 'USD', senderIin: '123456789', purposeText: 'General' };
    const results = scoreTransaction(tx, mockInvoices);
    expect(results[0].score).toBe(30);
  });

  it('should give +20 for exact amount match', () => {
    const tx = { amount: 1000.0, currency: 'USD', purposeText: 'General' };
    const results = scoreTransaction(tx, mockInvoices);
    expect(results[0].invoiceId).toBe('INV-101');
    expect(results[0].score).toBe(20);
  });

  it('should aggregate scores correctly (Full Match)', () => {
    const tx = { 
      amount: 1000.0, 
      currency: 'USD', 
      senderIin: '123456789', 
      purposeText: 'Invoice INV-101' 
    };
    const results = scoreTransaction(tx, mockInvoices);
    expect(results[0].score).toBe(100); // 20 + 30 + 50
  });

  it('should return multiple candidates sorted by score', () => {
    const tx = { 
      amount: 500.0, // Matches INV-202 amount
      currency: 'USD', 
      senderIin: '123456789', // Matches both clients
      purposeText: 'Partial for INV-101' // Matches INV-101 ID
    };
    const results = scoreTransaction(tx, mockInvoices);
    // INV-101: 30 (IIN) + 50 (Text) = 80
    // INV-202: 30 (IIN) + 20 (Amount) = 50
    expect(results[0].invoiceId).toBe('INV-101');
    expect(results[0].score).toBe(80);
    expect(results[1].invoiceId).toBe('INV-202');
    expect(results[1].score).toBe(50);
  });
});
