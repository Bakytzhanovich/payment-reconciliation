import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Start seeding...')

  // Clear data in correct order
  await prisma.paymentAllocation.deleteMany()
  await prisma.auditLog.deleteMany()
  await prisma.bankTransaction.deleteMany()
  await prisma.invoice.deleteMany()
  await prisma.client.deleteMany()

  // Seed Clients
  const clientA = await prisma.client.create({
    data: {
      name: 'Tech Corp LLC',
      iin: '123456789012',
      bin: '9876543210',
    },
  })

  const clientB = await prisma.client.create({
    data: {
      name: 'Retail Group',
      iin: '555666777888',
    },
  })

  const clientC = await prisma.client.create({
    data: {
      name: 'Indie Developer',
      iin: '111222333444',
    },
  })

  // Seed Invoices
  const invoices = [
    {
      id: 'INV-101',
      clientId: clientA.id,
      amount: 1500.50,
      currency: 'USD',
      dueDate: new Date('2024-05-01'),
      status: 'PENDING',
    },
    {
      id: 'INV-102',
      clientId: clientA.id,
      amount: 3000.00,
      currency: 'USD',
      dueDate: new Date('2024-05-15'),
      status: 'PENDING',
    },
    {
      id: 'INV-201',
      clientId: clientB.id,
      amount: 750.00,
      currency: 'USD',
      dueDate: new Date('2024-04-20'),
      status: 'PENDING',
    },
    {
      id: 'INV-301',
      clientId: clientC.id,
      amount: 120.00,
      currency: 'USD',
      dueDate: new Date('2024-04-10'),
      status: 'PENDING',
    },
  ]

  for (const inv of invoices) {
    await prisma.invoice.create({
      data: inv,
    })
  }

  console.log('Seed completed successfully.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
