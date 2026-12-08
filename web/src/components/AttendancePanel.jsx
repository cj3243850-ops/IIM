import React, { useState } from 'react';
import { Filter } from 'lucide-react';

const SESSIONS_DATA = [
  {
    id: '66198286',
    date: '31 Oct 2026',
    subjectCode: 'CS301',
    subjectName: 'Data Structures & Algorithms',
    type: 'RTU_THEORY',
    faculty: 'Dr. Vikram Rathore',
    dept: 'CSE',
    section: 'A',
    present: 54,
    total: 60,
  },
  {
    id: '53b972b8',
    date: '31 Oct 2026',
    subjectCode: 'CS302',
    subjectName: 'Object Oriented Programming',
    type: 'RTU_THEORY',
    faculty: 'Dr. Vikram Rathore',
    dept: 'CSE',
    section: 'B',
    present: 49,
    total: 58,
  },
  {
    id: '7e0ae8f1',
    date: '30 Oct 2026',
    subjectCode: 'EC302',
    subjectName: 'Digital Electronics Lab',
    type: 'LAB',
    faculty: 'Dr. Neeraj Jain',
    dept: 'ECE',
    section: 'A',
    present: 28,
    total: 30,
  },
  {
    id: 'b061be9f',
    date: '30 Oct 2026',
    subjectCode: 'ME302',
    subjectName: 'CAD/CAM Workshop Training',
    type: 'TRAINING',
    faculty: 'Prof. R. K. Verma',
    dept: 'ME',
    section: 'A',
    present: 41,
    total: 55,
  },
];

export default function AttendancePanel() {
  const [typeFilter, setTypeFilter] = useState('ALL');

  const filteredSessions = SESSIONS_DATA.filter((s) => {
    if (typeFilter === 'ALL') return true;
    if (typeFilter === 'CLASS') return s.type === 'RTU_THEORY';
    return s.type === typeFilter;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-zinc-600" />
          <span className="text-xs font-extrabold text-zinc-950">
            Filter Session Type:
          </span>
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {[
            { key: 'ALL', label: 'All Sessions' },
            { key: 'CLASS', label: 'Classes' },
            { key: 'LAB', label: 'Labs' },
            { key: 'TRAINING', label: 'Training' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setTypeFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                typeFilter === tab.key
                  ? 'bg-zinc-950 text-white border-zinc-950'
                  : 'bg-[#f5f4f0] text-zinc-700 border-zinc-300 hover:text-zinc-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-zinc-300 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-300 bg-[#eae8e1] text-[11px] font-extrabold uppercase tracking-wider text-zinc-700">
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Subject</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Faculty</th>
                <th className="py-3.5 px-4">Class</th>
                <th className="py-3.5 px-4 text-right">Turnout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {filteredSessions.map((row) => {
                const pct = Math.round((row.present / row.total) * 100);
                return (
                  <tr key={row.id} className="hover:bg-[#f5f4f0] transition">
                    <td className="py-3.5 px-4 text-zinc-700 font-semibold">
                      {row.date}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-extrabold text-zinc-950">{row.subjectName}</p>
                      <p className="text-[11px] font-mono font-bold text-zinc-600">
                        {row.subjectCode}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-[#f5f4f0] border border-zinc-300 text-[10px] font-extrabold text-zinc-800">
                        {row.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-zinc-900">
                      {row.faculty}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-zinc-600">
                      {row.dept} • Sec {row.section}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span className="font-extrabold text-zinc-950">
                        {row.present}/{row.total}
                      </span>
                      <span className="ml-2 px-2 py-0.5 rounded bg-zinc-950 text-white font-black text-[10px]">
                        {pct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}