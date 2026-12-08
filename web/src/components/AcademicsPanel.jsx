import React, { useState } from 'react';
import { Award, Search } from 'lucide-react';

const MIDTERM_DATA = [
  { roll: '25CSA08', name: 'Chetan Joshi', subjectCode: 'CS301', subjectName: 'Data Structures & Algorithms', mt1: 28, mt2: 24, max: 30, sgpa: '8.38', backlogs: 0 },
  { roll: '25CSA08', name: 'Chetan Joshi', subjectCode: 'CS302', subjectName: 'Object Oriented Programming', mt1: 27, mt2: 21, max: 30, sgpa: '8.38', backlogs: 0 },
  { roll: '25CSA08', name: 'Chetan Joshi', subjectCode: 'CS303', subjectName: 'Software Engineering', mt1: 19, mt2: 15, max: 30, sgpa: '8.38', backlogs: 0 },
  { roll: '25CSA00', name: 'Aarav Sharma', subjectCode: 'CS301', subjectName: 'Data Structures & Algorithms', mt1: 25, mt2: 26, max: 30, sgpa: '8.72', backlogs: 0 },
  { roll: '25CSA09', name: 'Rohan Verma', subjectCode: 'CS301', subjectName: 'Data Structures & Algorithms', mt1: 14, mt2: 16, max: 30, sgpa: '6.95', backlogs: 1 },
];

export default function AcademicsPanel() {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('ALL');

  const filtered = MIDTERM_DATA.filter((m) => {
    const matchSub = subjectFilter === 'ALL' || m.subjectCode === subjectFilter;
    const q = search.toLowerCase();
    const matchSearch =
      m.roll.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.subjectName.toLowerCase().includes(q);
    return matchSub && matchSearch;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 justify-between sm:items-center shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Roll No, Name, or Subject..."
            className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-zinc-950 placeholder-zinc-500 outline-none"
          />
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {['ALL', 'CS301', 'CS302', 'CS303'].map((code) => (
            <button
              key={code}
              onClick={() => setSubjectFilter(code)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                subjectFilter === code
                  ? 'bg-zinc-950 text-white border-zinc-950'
                  : 'bg-[#f5f4f0] text-zinc-700 border-zinc-300 hover:text-zinc-950'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-zinc-300 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-300 bg-[#eae8e1] text-[11px] font-extrabold uppercase tracking-wider text-zinc-700">
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Subject</th>
                <th className="py-3.5 px-4">Midterm 1</th>
                <th className="py-3.5 px-4">Midterm 2</th>
                <th className="py-3.5 px-4">CGPA</th>
                <th className="py-3.5 px-4 text-right">Standing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {filtered.map((row, idx) => (
                <tr key={`${row.roll}-${row.subjectCode}-${idx}`} className="hover:bg-[#f5f4f0] transition">
                  <td className="py-3.5 px-4">
                    <p className="font-extrabold text-zinc-950">{row.name}</p>
                    <p className="text-[11px] font-mono font-bold text-zinc-600">{row.roll}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-mono font-extrabold text-zinc-950 mr-2">{row.subjectCode}</span>
                    <span className="text-zinc-700 font-medium">{row.subjectName}</span>
                  </td>
                  <td className="py-3.5 px-4 font-extrabold text-zinc-950">
                    {row.mt1} <span className="text-zinc-500 font-normal">/ {row.max}</span>
                  </td>
                  <td className="py-3.5 px-4 font-extrabold text-zinc-950">
                    {row.mt2} <span className="text-zinc-500 font-normal">/ {row.max}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1 font-black text-zinc-950">
                      <Award className="w-3.5 h-3.5 text-zinc-600" />
                      {row.sgpa}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span
                      className={`px-2.5 py-1 rounded-md text-[10px] font-black ${
                        row.backlogs === 0
                          ? 'bg-zinc-950 text-white'
                          : 'bg-[#f5f4f0] text-zinc-900 border border-zinc-400'
                      }`}
                    >
                      {row.backlogs === 0 ? 'PASS • 0 BACK' : `${row.backlogs} BACKLOG`}
                    </span>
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