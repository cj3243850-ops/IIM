import React, { useState } from 'react';
import { Search, Plus, Trash2, X } from 'lucide-react';

const INITIAL_STUDENTS = [
  { roll: '25CSA00', name: 'Aarav Sharma', dept: 'CSE', sem: 3, section: 'A', batch: '2025-2029', attendance: '91.5%' },
  { roll: '25CSA08', name: 'Chetan Joshi', dept: 'CSE', sem: 3, section: 'A', batch: '2025-2029', attendance: '84.0%' },
  { roll: '25CSA04', name: 'Neha Choudhary', dept: 'CSE', sem: 3, section: 'A', batch: '2025-2029', attendance: '88.2%' },
  { roll: '25CSA09', name: 'Rohan Verma', dept: 'CSE', sem: 3, section: 'A', batch: '2025-2029', attendance: '72.4% (LOW)' },
  { roll: '25ECA02', name: 'Kunal Singh', dept: 'ECE', sem: 3, section: 'A', batch: '2025-2029', attendance: '86.0%' },
  { roll: '25MEA05', name: 'Devansh Paliwal', dept: 'ME', sem: 3, section: 'A', batch: '2025-2029', attendance: '79.5%' },
  { roll: '25CEB07', name: 'Harshvardhan Rao', dept: 'CE', sem: 3, section: 'B', batch: '2025-2029', attendance: '68.0% (LOW)' },
];

export default function StudentsPanel() {
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    roll: '',
    name: '',
    dept: 'CSE',
    sem: '3',
    section: 'A',
    batch: '2025-2029',
  });

  const filtered = students.filter((s) => {
    const matchesDept = deptFilter === 'ALL' || s.dept === deptFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      s.roll.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.batch.toLowerCase().includes(q);
    return matchesDept && matchesSearch;
  });

  const handleAddStudent = (e) => {
    e.preventDefault();
    if (!form.roll.trim() || !form.name.trim()) return;
    setStudents((prev) => [
      {
        roll: form.roll.trim().toUpperCase(),
        name: form.name.trim(),
        dept: form.dept,
        sem: Number(form.sem) || 1,
        section: form.section.trim().toUpperCase() || 'A',
        batch: form.batch.trim() || '2025-2029',
        attendance: '100.0%',
      },
      ...prev,
    ]);
    setForm({ roll: '', name: '', dept: 'CSE', sem: '3', section: 'A', batch: '2025-2029' });
    setModalOpen(false);
  };

  const handleDelete = (roll) => {
    setStudents((prev) => prev.filter((s) => s.roll !== roll));
  };

  return (
    <div className="space-y-5">
      {/* Top Controls */}
      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center shadow-xs">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roll number or student name..."
              className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-zinc-950 placeholder-zinc-500 outline-none"
            />
          </div>

          <div className="flex gap-1.5 flex-wrap">
            {['ALL', 'CSE', 'ECE', 'ME', 'CE'].map((dept) => (
              <button
                key={dept}
                onClick={() => setDeptFilter(dept)}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                  deptFilter === dept
                    ? 'bg-zinc-950 text-white border-zinc-950'
                    : 'bg-[#f5f4f0] text-zinc-700 border-zinc-300 hover:text-zinc-950'
                }`}
              >
                {dept === 'ALL' ? 'All Branches' : dept}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="bg-zinc-950 text-white hover:bg-zinc-800 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Enroll Student</span>
        </button>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-zinc-300 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-300 bg-[#eae8e1] text-[11px] font-extrabold uppercase tracking-wider text-zinc-700">
                <th className="py-3.5 px-4">Roll Number</th>
                <th className="py-3.5 px-4">Student Name</th>
                <th className="py-3.5 px-4">Branch</th>
                <th className="py-3.5 px-4">Semester & Sec</th>
                <th className="py-3.5 px-4">Batch</th>
                <th className="py-3.5 px-4">Attendance</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-zinc-600 font-medium">
                    No student records match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const isLow = s.attendance.includes('LOW');
                  return (
                    <tr key={s.roll} className="hover:bg-[#f5f4f0] transition">
                      <td className="py-3.5 px-4 font-mono font-extrabold text-zinc-950">
                        {s.roll}
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-zinc-950">
                        {s.name}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-[#f5f4f0] border border-zinc-300 font-bold text-zinc-800 text-[11px]">
                          {s.dept}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-zinc-700">
                        Sem {s.sem} • Sec {s.section}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-600">{s.batch}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold ${
                            isLow
                              ? 'bg-zinc-950 text-white'
                              : 'bg-[#f5f4f0] text-zinc-900 border border-zinc-300'
                          }`}
                        >
                          {s.attendance}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleDelete(s.roll)}
                          title="Remove Student"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-200 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Student Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-zinc-950/60 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-zinc-300 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-sm font-extrabold text-zinc-950">
                Enroll New Student
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-zinc-500 hover:text-zinc-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddStudent} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                  Roll Number
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 25CSA12"
                  value={form.roll}
                  onChange={(e) => setForm({ ...form, roll: e.target.value })}
                  className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-950 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                  Student Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Siddharth Mehta"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-950 outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Department
                  </label>
                  <select
                    value={form.dept}
                    onChange={(e) => setForm({ ...form, dept: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 rounded-xl px-2.5 py-2 text-xs font-bold text-zinc-950 outline-none"
                  >
                    <option value="CSE">CSE</option>
                    <option value="ECE">ECE</option>
                    <option value="ME">ME</option>
                    <option value="CE">CE</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Semester
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={form.sem}
                    onChange={(e) => setForm({ ...form, sem: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Section
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={form.section}
                    onChange={(e) => setForm({ ...form, section: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 text-xs font-bold text-zinc-700 hover:text-zinc-950 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-zinc-950 text-white text-xs font-extrabold hover:bg-zinc-800 cursor-pointer"
                >
                  Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}