import React, { useState } from 'react';
import { Plus, BookOpen, X } from 'lucide-react';

const INITIAL_FACULTY = [
  {
    id: 'FAC-01',
    name: 'Dr. Vikram Rathore',
    dept: 'CSE',
    designation: 'Professor & HOD',
    allocations: [
      { code: 'CS301', subject: 'Data Structures & Algorithms', type: 'RTU_THEORY', sem: 3, section: 'A' },
      { code: 'CS302', subject: 'Object Oriented Programming', type: 'RTU_THEORY', sem: 1, section: 'B' },
    ],
  },
  {
    id: 'FAC-02',
    name: 'Dr. Neeraj Jain',
    dept: 'ECE',
    designation: 'Associate Professor',
    allocations: [
      { code: 'EC301', subject: 'Digital System Design', type: 'RTU_THEORY', sem: 3, section: 'A' },
      { code: 'EC302', subject: 'Digital Electronics Lab', type: 'LAB', sem: 3, section: 'A' },
    ],
  },
  {
    id: 'FAC-03',
    name: 'Prof. Ananya Sharma',
    dept: 'CSE',
    designation: 'Assistant Professor',
    allocations: [
      { code: 'CS303', subject: 'Software Engineering', type: 'RTU_THEORY', sem: 3, section: 'A' },
    ],
  },
];

export default function FacultyPanel() {
  const [facultyList, setFacultyList] = useState(INITIAL_FACULTY);
  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [selectedFacultyId, setSelectedFacultyId] = useState('FAC-01');

  const [allocForm, setAllocForm] = useState({
    code: '',
    subject: '',
    type: 'RTU_THEORY',
    sem: '3',
    section: 'A',
  });

  const handleAssignSubject = (e) => {
    e.preventDefault();
    if (!allocForm.code.trim() || !allocForm.subject.trim()) return;

    setFacultyList((prev) =>
      prev.map((f) => {
        if (f.id !== selectedFacultyId) return f;
        return {
          ...f,
          allocations: [
            ...f.allocations,
            {
              code: allocForm.code.trim().toUpperCase(),
              subject: allocForm.subject.trim(),
              type: allocForm.type,
              sem: Number(allocForm.sem) || 3,
              section: allocForm.section.trim().toUpperCase() || 'A',
            },
          ],
        };
      })
    );

    setAllocForm({ code: '', subject: '', type: 'RTU_THEORY', sem: '3', section: 'A' });
    setAllocModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="text-sm font-extrabold text-zinc-950">
            Faculty Directory & Course Allocations
          </h2>
          <p className="text-xs text-zinc-600">
            Manage subject mappings for RTU Theory, Labs, and Training
          </p>
        </div>

        <button
          onClick={() => setAllocModalOpen(true)}
          className="bg-zinc-950 text-white hover:bg-zinc-800 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Assign Subject</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {facultyList.map((fac) => (
          <div
            key={fac.id}
            className="bg-white border border-zinc-300 rounded-2xl p-5 flex flex-col justify-between shadow-xs"
          >
            <div>
              <span className="text-[10px] font-mono font-extrabold px-2.5 py-0.5 rounded bg-[#f5f4f0] border border-zinc-300 text-zinc-800">
                {fac.dept} • {fac.id}
              </span>
              <h3 className="text-base font-extrabold text-zinc-950 mt-2">
                {fac.name}
              </h3>
              <p className="text-xs font-medium text-zinc-600">{fac.designation}</p>

              <div className="mt-4 pt-4 border-t border-zinc-200 space-y-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">
                  Assigned Subjects ({fac.allocations.length})
                </p>

                {fac.allocations.map((al, i) => (
                  <div
                    key={`${al.code}-${i}`}
                    className="p-2.5 rounded-xl bg-[#f5f4f0] border border-zinc-300 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-zinc-950 truncate">
                        {al.code} — {al.subject}
                      </p>
                      <p className="text-[10px] font-semibold text-zinc-600 mt-0.5">
                        Sem {al.sem} • Sec {al.section} • {al.type}
                      </p>
                    </div>
                    <BookOpen className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {allocModalOpen && (
        <div className="fixed inset-0 bg-zinc-950/60 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-zinc-300 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-sm font-extrabold text-zinc-950">
                Allocate Subject to Faculty
              </h3>
              <button
                onClick={() => setAllocModalOpen(false)}
                className="text-zinc-500 hover:text-zinc-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAssignSubject} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                  Select Faculty
                </label>
                <select
                  value={selectedFacultyId}
                  onChange={(e) => setSelectedFacultyId(e.target.value)}
                  className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
                >
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.dept})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Subject Code
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CS304"
                    value={allocForm.code}
                    onChange={(e) => setAllocForm({ ...allocForm, code: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-medium text-zinc-950 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Course Type
                  </label>
                  <select
                    value={allocForm.type}
                    onChange={(e) => setAllocForm({ ...allocForm, type: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
                  >
                    <option value="RTU_THEORY">RTU_THEORY</option>
                    <option value="LAB">LAB</option>
                    <option value="TRAINING">TRAINING</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                  Subject Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Operating Systems"
                  value={allocForm.subject}
                  onChange={(e) => setAllocForm({ ...allocForm, subject: e.target.value })}
                  className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-medium text-zinc-950 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Semester
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={allocForm.sem}
                    onChange={(e) => setAllocForm({ ...allocForm, sem: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Section
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={allocForm.section}
                    onChange={(e) => setForm({ ...allocForm, section: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAllocModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 text-xs font-bold text-zinc-700 hover:text-zinc-950 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-zinc-950 text-white text-xs font-extrabold hover:bg-zinc-800 cursor-pointer"
                >
                  Confirm Allocation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}