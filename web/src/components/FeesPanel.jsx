import React, { useState } from 'react';
import { Search, CheckCircle2, AlertCircle } from 'lucide-react';

const INITIAL_FEES = [
  { id: 'INV-2026-01', roll: '25CSA08', name: 'Chetan Joshi', sem: 3, total: 48500, paid: 48500, due: 0, status: 'PAID', receipt: 'RCPT-8841' },
  { id: 'INV-2026-02', roll: '25CSA00', name: 'Aarav Sharma', sem: 3, total: 48500, paid: 30000, due: 18500, status: 'PARTIAL', receipt: 'RCPT-8812' },
  { id: 'INV-2026-03', roll: '25CSA09', name: 'Rohan Verma', sem: 3, total: 48500, paid: 0, due: 48500, status: 'PENDING', receipt: '—' },
  { id: 'INV-2026-04', roll: '25ECA02', name: 'Kunal Singh', sem: 3, total: 46000, paid: 46000, due: 0, status: 'PAID', receipt: 'RCPT-8790' },
  { id: 'INV-2026-05', roll: '25MEA05', name: 'Devansh Paliwal', sem: 3, total: 46000, paid: 20000, due: 26000, status: 'PARTIAL', receipt: 'RCPT-8755' },
];

export default function FeesPanel() {
  const [records, setRecords] = useState(INITIAL_FEES);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = records.filter((r) => {
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch =
      r.roll.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const totalCollected = records.reduce((acc, r) => acc + r.paid, 0);
  const totalPending = records.reduce((acc, r) => acc + r.due, 0);

  const markAsPaid = (id) => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              paid: r.total,
              due: 0,
              status: 'PAID',
              receipt: `RCPT-${Math.floor(1000 + Math.random() * 9000)}`,
            }
          : r
      )
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-300 rounded-2xl p-5 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
            Total Collected (Sem 3)
          </p>
          <p className="text-2xl font-black text-zinc-950 mt-2">
            ₹{totalCollected.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white border border-zinc-300 rounded-2xl p-5 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
            Pending Dues
          </p>
          <p className="text-2xl font-black text-zinc-950 mt-2">
            ₹{totalPending.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white border border-zinc-300 rounded-2xl p-5 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
            Clearance Rate
          </p>
          <p className="text-2xl font-black text-zinc-950 mt-2">
            {Math.round((totalCollected / (totalCollected + totalPending || 1)) * 100)}%
          </p>
        </div>
      </div>

      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 justify-between sm:items-center shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Roll No, Student Name, or Invoice..."
            className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-zinc-950 placeholder-zinc-500 outline-none"
          />
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {['ALL', 'PAID', 'PARTIAL', 'PENDING'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-zinc-950 text-white border-zinc-950'
                  : 'bg-[#f5f4f0] text-zinc-700 border-zinc-300 hover:text-zinc-950'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-zinc-300 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-300 bg-[#eae8e1] text-[11px] font-extrabold uppercase tracking-wider text-zinc-700">
                <th className="py-3.5 px-4">Invoice</th>
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Total Fee</th>
                <th className="py-3.5 px-4">Paid</th>
                <th className="py-3.5 px-4">Balance Due</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#f5f4f0] transition">
                  <td className="py-3.5 px-4 font-mono font-bold text-zinc-700">{row.id}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-extrabold text-zinc-950">{row.name}</p>
                    <p className="text-[11px] font-mono text-zinc-600">{row.roll} • Sem {row.sem}</p>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-zinc-700">₹{row.total.toLocaleString('en-IN')}</td>
                  <td className="py-3.5 px-4 font-extrabold text-zinc-950">₹{row.paid.toLocaleString('en-IN')}</td>
                  <td className="py-3.5 px-4 font-bold text-zinc-600">₹{row.due.toLocaleString('en-IN')}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-black ${
                        row.status === 'PAID'
                          ? 'bg-zinc-950 text-white'
                          : 'bg-[#f5f4f0] text-zinc-800 border border-zinc-400'
                      }`}
                    >
                      {row.status === 'PAID' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertCircle className="w-3 h-3" />
                      )}
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {row.status !== 'PAID' ? (
                      <button
                        onClick={() => markAsPaid(row.id)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-950 text-white hover:bg-zinc-800 text-[11px] font-extrabold transition cursor-pointer"
                      >
                        Mark Paid
                      </button>
                    ) : (
                      <span className="font-mono font-bold text-[11px] text-zinc-500">{row.receipt}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}