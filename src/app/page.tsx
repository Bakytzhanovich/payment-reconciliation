'use client';

import { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  FileSearch, 
  Loader2, 
  ChevronRight,
  User,
  History
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Transaction = {
  id: string;
  date: string;
  amount: number;
  currency: string;
  senderName: string;
  senderIin?: string;
  purposeText: string;
  status: 'UNMATCHED' | 'NEEDS_REVIEW' | 'MATCHED';
  candidateMatches?: string; // JSON
};

type Invoice = {
  id: string;
  clientId: string;
  client: { name: string; iin: string; bin: string };
  amount: number;
  currency: string;
  status: string;
};

export default function ReconcileDashboard() {
  const [activeTab, setActiveTab] = useState<'MATCHED' | 'NEEDS_REVIEW' | 'UNMATCHED'>('NEEDS_REVIEW');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [selectedInvoices, setSelectedInvoices] = useState<{ id: string; amount: number }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [txRes, invRes] = await Promise.all([
        fetch('/api/transactions'),
        fetch('/api/invoices')
      ]);
      const txData = await txRes.json();
      const invData = await invRes.json();
      setTransactions(txData);
      setInvoices(invData);
    } catch (e) {
      console.error('Fetch error:', e);
    } finally {
      setLoading(false);
    }
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/reconcile', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        alert(`Import successful: ${data.results.imported} new transactions, ${data.results.skipped} duplicates skipped.`);
        fetchData();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (e) {
      alert('Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirm = async () => {
    if (!selectedTx || selectedInvoices.length === 0) return;

    try {
      const res = await fetch('/api/reconcile/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: selectedTx.id,
          allocations: selectedInvoices,
          operatorId: 'operator-1'
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedTx(null);
        setSelectedInvoices([]);
        fetchData();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (e) {
      alert('Confirmation failed');
    }
  };

  const filteredTx = transactions.filter(tx => tx.status === activeTab);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10 px-6 py-4 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg text-white">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Payment Reconciliation</h1>
            <p className="text-xs text-slate-500 font-medium">Automatic matching & verification system</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleUpload} 
            className="hidden" 
            accept=".csv"
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-all shadow-sm disabled:opacity-50"
          >
            {uploading ? <Loader2 className="animate-spin" size={18} /> : <Upload size={18} />}
            Upload Statement
          </button>
          <div className="h-8 w-[1px] bg-slate-200 mx-2" />
          <div className="flex items-center gap-2 text-slate-600">
            <User size={20} className="text-slate-400" />
            <span className="text-sm font-medium">Admin Operator</span>
          </div>
        </div>
      </header>

      <main className="flex-1 p-6 flex flex-col gap-6 max-w-7xl mx-auto w-full">
        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-6">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">Auto-matched</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">
              {transactions.filter(t => t.status === 'MATCHED').length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">Needs Review</p>
            <p className="text-3xl font-bold text-indigo-600 mt-1">
              {transactions.filter(t => t.status === 'NEEDS_REVIEW').length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">Unmatched</p>
            <p className="text-3xl font-bold text-amber-600 mt-1">
              {transactions.filter(t => t.status === 'UNMATCHED').length}
            </p>
          </div>
        </div>

        {/* Search & Tabs */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col flex-1">
          <div className="flex border-b">
            {(['MATCHED', 'NEEDS_REVIEW', 'UNMATCHED'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-6 py-4 text-sm font-semibold transition-all border-b-2",
                  activeTab === tab 
                    ? "border-indigo-600 text-indigo-600 bg-indigo-50/30" 
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                )}
              >
                {tab.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-auto p-4">
            {loading ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="animate-spin mb-2" size={32} />
                <p>Loading transactions...</p>
              </div>
            ) : filteredTx.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center">
                <FileSearch size={48} className="mb-3 opacity-20" />
                <p className="font-medium">No transactions found in this section</p>
                <p className="text-sm">Upload a new bank statement to get started</p>
              </div>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="text-slate-400 text-xs font-bold uppercase tracking-wider border-b">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Sender</th>
                    <th className="px-4 py-3">Purpose</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTx.map((tx) => (
                    <tr 
                      key={tx.id} 
                      className="group cursor-pointer hover:bg-slate-50 transition-colors"
                      onClick={() => {
                        setSelectedTx(tx);
                        // Pre-populate candidate matches if any
                        const cands = tx.candidateMatches ? JSON.parse(tx.candidateMatches) : [];
                        if (cands.length > 0) {
                          setSelectedInvoices([{ id: cands[0].invoiceId, amount: tx.amount }]);
                        } else {
                          setSelectedInvoices([]);
                        }
                      }}
                    >
                      <td className="px-4 py-4 text-sm font-medium text-slate-600">
                        {new Date(tx.date).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-bold text-slate-900">{tx.senderName}</p>
                        <p className="text-xs text-slate-500">{tx.senderIin || 'No IIN'}</p>
                      </td>
                      <td className="px-4 py-4 max-w-md">
                        <p className="text-sm text-slate-600 truncate">{tx.purposeText}</p>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <p className="text-sm font-bold text-slate-900">
                          {tx.amount.toLocaleString()} <span className="text-xs text-slate-400">{tx.currency}</span>
                        </p>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <ChevronRight size={18} className="text-slate-300 group-hover:text-indigo-400 transition-colors" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>

      {/* Reconciliation Drawer */}
      {selectedTx && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-end z-50">
          <div className="bg-white w-full max-w-2xl shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Reconcile Payment</h2>
                <p className="text-sm text-slate-500">ID: {selectedTx.id}</p>
              </div>
              <button 
                onClick={() => setSelectedTx(null)}
                className="p-2 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <Plus size={24} className="rotate-45 text-slate-500" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-6 flex flex-col gap-8">
              {/* Transaction Detail Card */}
              <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-widest mb-3">Incoming Transaction</h3>
                <div className="grid grid-cols-2 gap-y-4">
                  <div>
                    <label className="text-xs text-slate-500 block">Sender Name</label>
                    <p className="text-sm font-bold text-slate-900">{selectedTx.senderName}</p>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block">Sender IIN</label>
                    <p className="text-sm font-bold text-slate-900">{selectedTx.senderIin || 'N/A'}</p>
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs text-slate-500 block">Purpose</label>
                    <p className="text-sm text-slate-900 italic">"{selectedTx.purposeText}"</p>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block">Amount</label>
                    <p className="text-lg font-bold text-indigo-600">{selectedTx.amount.toLocaleString()} {selectedTx.currency}</p>
                  </div>
                </div>
              </div>

              {/* Allocation Section */}
              <div className="flex flex-col gap-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-slate-900">Allocate to Invoices</h3>
                  <p className={cn(
                    "text-sm font-bold",
                    selectedInvoices.reduce((s, i) => s + i.amount, 0) > selectedTx.amount ? "text-red-600" : "text-slate-500"
                  )}>
                    Allocated: {selectedInvoices.reduce((s, i) => s + i.amount, 0).toLocaleString()} / {selectedTx.amount.toLocaleString()}
                  </p>
                </div>

                {/* Candidate Matches Banner */}
                {selectedTx.candidateMatches && JSON.parse(selectedTx.candidateMatches).length > 0 && (
                  <div className="bg-green-50 p-3 rounded-lg border border-green-100 flex gap-3 text-sm text-green-800">
                    <AlertCircle size={18} className="shrink-0" />
                    <div>
                      <p className="font-bold">Automated Suggestion Found</p>
                      <p className="text-green-700/80">Based on heuristics, we suggest matching to Invoice {JSON.parse(selectedTx.candidateMatches)[0].invoiceId}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  {selectedInvoices.map((alloc, idx) => (
                    <div key={idx} className="flex gap-2 items-end">
                      <div className="flex-1">
                        <label className="text-xs mb-1 block">Invoice ID</label>
                        <select 
                          value={alloc.id}
                          onChange={(e) => {
                            const newAllocs = [...selectedInvoices];
                            newAllocs[idx].id = e.target.value;
                            setSelectedInvoices(newAllocs);
                          }}
                          className="w-full border rounded-lg p-2 text-sm bg-white"
                        >
                          <option value="">Select an invoice...</option>
                          {invoices.map(inv => (
                            <option key={inv.id} value={inv.id}>
                              {inv.id} - {inv.client.name} ({inv.amount} {inv.currency})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-32">
                        <label className="text-xs mb-1 block">Amount</label>
                        <input 
                          type="number" 
                          value={alloc.amount}
                          onChange={(e) => {
                            const newAllocs = [...selectedInvoices];
                            newAllocs[idx].amount = parseFloat(e.target.value) || 0;
                            setSelectedInvoices(newAllocs);
                          }}
                          className="w-full border rounded-lg p-2 text-sm"
                        />
                      </div>
                      <button 
                        onClick={() => setSelectedInvoices(prev => prev.filter((_, i) => i !== idx))}
                        className="p-2.5 text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <Plus size={20} className="rotate-45" />
                      </button>
                    </div>
                  ))}
                  
                  <button 
                    onClick={() => setSelectedInvoices(prev => [...prev, { id: '', amount: 0 }])}
                    className="flex items-center gap-2 text-indigo-600 font-bold text-sm py-2 hover:text-indigo-700 transition-colors w-fit"
                  >
                    <Plus size={16} />
                    Add Split Payment
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 border-t bg-slate-50 flex gap-3">
              <button 
                onClick={() => setSelectedTx(null)}
                className="flex-1 px-4 py-3 rounded-xl font-bold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button 
                disabled={selectedInvoices.length === 0 || selectedInvoices.some(i => !i.id)}
                onClick={handleConfirm}
                className="flex-2 flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:shadow-none"
              >
                Confirm Reconciliation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
