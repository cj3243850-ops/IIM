import React, { useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';

const INITIAL_TICKETS = [
  { id: 'TKT-104', roll: '25CSA08', student: 'Chetan Joshi', category: 'Bonafide Certificate', subject: 'Request for Bonafide Certificate for Hackathon Travel', status: 'RESOLVED', date: '15 Nov 2026' },
  { id: 'TKT-105', roll: '25ECA02', student: 'Kunal Singh', category: 'Bus Transport', subject: 'Debari Route Morning Bus Timing Adjustment', status: 'OPEN', date: '16 Nov 2026' },
  { id: 'TKT-106', roll: '25MEA05', student: 'Devansh Paliwal', category: 'Library / Lab', subject: 'MATLAB License Access on Workstation 14', status: 'OPEN', date: '16 Nov 2026' },
];

export default function WelfarePanel() {
  const [tickets, setTickets] = useState(INITIAL_TICKETS);

  const toggleResolve = (id) => {
    setTickets((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status: t.status === 'OPEN' ? 'RESOLVED' : 'OPEN' }
          : t
      )
    );
  };

  return (
    <div className="space-y-4">
      {tickets.map((t) => (
        <div
          key={t.id}
          className="bg-white border border-zinc-300 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
        >
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-black text-zinc-950">{t.id}</span>
              <span className="px-2 py-0.5 rounded bg-[#f5f4f0] border border-zinc-300 text-[10px] font-extrabold text-zinc-800">
                {t.category}
              </span>
              <span className="text-[11px] font-medium text-zinc-500">{t.date}</span>
            </div>

            <h3 className="text-sm font-extrabold text-zinc-950 mt-2">{t.subject}</h3>
            <p className="text-xs text-zinc-600 mt-0.5">
              Raised by: <span className="text-zinc-950 font-bold">{t.student}</span> ({t.roll})
            </p>
          </div>

          <button
            onClick={() => toggleResolve(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
              t.status === 'RESOLVED'
                ? 'bg-[#f5f4f0] text-zinc-800 border border-zinc-300'
                : 'bg-zinc-950 text-white hover:bg-zinc-800'
            }`}
          >
            {t.status === 'RESOLVED' ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Resolved</span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4" />
                <span>Mark Resolved</span>
              </>
            )}
          </button>
        </div>
      ))}
    </div>
  );
}