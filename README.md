# Payment Reconciliation System (MVP)

A web-based system to reconcile bank statement transactions against issued invoices using heuristic scoring.

## Tech Stack
- **Framework**: Next.js 15 (App Router)
- **Database**: SQLite
- **ORM**: Prisma
- **Styling**: Tailwind CSS
- **Testing**: Jest

---

## Run Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Database Setup & Seeding
This will create the SQLite database, apply migrations, and seed it with mock clients and invoices.
```bash
npx prisma migrate dev --name init
npx prisma db seed
```

### 3. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the dashboard.

### 4. Run Tests
```bash
npm test
```

---

## How to Test Reconciliation
1. Open the dashboard.
2. Click **"Upload Statement"**.
3. Upload a CSV file matching the following format:

**Sample CSV Content (`statement.csv`):**
```csv
tx_id,date,amount,currency,sender_name,sender_iin,purpose_text
TX_1001,2024-04-10,120.00,USD,Indie Developer,111222333444,Payment for INV-301
TX_1002,2024-05-01,1500.50,USD,Tech Corp LLC,123456789012,Monthly service
TX_1003,2024-05-10,500.00,USD,Random Person,,Gift
```

- **TX_1001** will be **Auto-matched** (Full 100 score: IIN, Amount, and ID match).
- **TX_1002** will be in **Needs Review** (50 score: IIN and Amount match, but no invoice ID in text).
- **TX_1003** will be **Unmatched** (0 score).

---

## Assumptions
1. **Currency**: Payments and invoices are assumed to be in the same currency (e.g., USD). Currency conversion logic is omitted for the MVP.
2. **Simplified Identity**: `sender_iin` is the primary reliable identifier for automated matching across multiple invoices.
3. **Operator Identity**: Currently hardcoded as `operator-1` in the audit log for simplicity.
4. **Data Size**: The system processes CSVs synchronously, assuming reasonable file sizes (< 10MB).

## What is NOT Implemented (and Why)
1. **Multi-Currency Support**: Adds significant complexity with exchange rate lookups; prioritized the core matching engine instead.
2. **User Authentication**: Out of scope for this task, but essential for a production audit log.
3. **Reverting Confirmations**: Once confirmed, a transaction is marked as `MATCHED`. Implementing a "Undo" flow requires complex balance recalculations.
4. **Fuzzy String Matching**: Currently uses exact substring search. Levinshtein distance or ML-based matching would be the next step.

## What I would do with 8 more hours
1. **Fuzzy Matching**: Implement Levenshtein distance for `sender_name` and `purpose_text` to catch typos in invoice references.
2. **Historical Learning**: If an operator manually matches a specific IIN to a specific Client multiple times, the system should suggest that Client automatically for future transactions without IIN matches.
3. **Advance Management**: Explicitly handle "Advance Payments" by creating a credit balance for the client instead of just marking the transaction as matched.
4. **Batch Confirmation**: Allow operators to select multiple "Auto-matched" items and confirm them in one click.

## Trade-offs
1. **SQLite**: Chosen for zero-config portability and ease of review. For production, PostgreSQL is required for better transaction isolation.
2. **Next.js App Router for API**: Simplifies deployment and shared types, but potentially slower than a dedicated Go/Rust backend for extremely large file processing.
3. **Rules over ML**: Rule-based scoring is transparent and easy to debug for operators. ML matching is more "magical" but harder to justify in an audit log without explaining *why* it matched.

---

## Audit Log
Every confirmation is recorded in the `AuditLog` table with a JSON blob containing the original request and the result. This can be viewed directly in the database (`dev.db`).
