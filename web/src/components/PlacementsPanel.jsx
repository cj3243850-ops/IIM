import React, { useState } from 'react';
import { Briefcase, Plus, X } from 'lucide-react';

const INITIAL_DRIVES = [
  { id: 1, company: 'TCS Digital / Prime', role: 'Systems Engineer', packageLpa: '7.0 – 9.0 LPA', eligibleDept: 'CSE, ECE', minCgpa: '7.0', date: '24 Nov 2026', applicants: 142 },
  { id: 2, company: 'Secure Meters Udaipur', role: 'Embedded & Firmware Trainee', packageLpa: '6.5 LPA', eligibleDept: 'ECE, EE, CSE', minCgpa: '6.5', date: '02 Dec 2026', applicants: 89 },
  { id: 3, company: 'Arcgate', role: 'Associate Software Analyst', packageLpa: '5.2 LPA', eligibleDept: 'ALL BRANCHES', minCgpa: '6.0', date: '10 Dec 2026', applicants: 210 },
];

export default function PlacementsPanel() {
  const [drives, setDrives] = useState(INITIAL_DRIVES);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    company: '',
    role: '',
    packageLpa: '',
    eligibleDept: 'CSE, ECE',
    minCgpa: '7.0',
    date: '',
  });

  const handleAddDrive = (e) => {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) return;
    setDrives((prev) => [
      {
        id: Date.now(),
        company: form.company.trim(),
        role: form.role.trim(),
        packageLpa: form.packageLpa.trim() || '6.0 LPA',
        eligibleDept: form.eligibleDept.trim() || 'ALL',
        minCgpa: form.minCgpa || '6.5',
        date: form.date || 'Upcoming',
        applicants: 0,
      },
      ...prev,
    ]);
    setForm({ company: '', role: '', packageLpa: '', eligibleDept: 'CSE, ECE', minCgpa: '7.0', date: '' });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="text-sm font-extrabold text-zinc-950">
            Training & Placement Cell Drives
          </h2>
          <p className="text-xs text-zinc-600">
            Manage campus recruitment drives and eligibility criteria
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="bg-zinc-950 text-white hover:bg-zinc-800 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Post Recruitment Drive</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {drives.map((d) => (
          <div
            key={d.id}
            className="bg-white border border-zinc-300 rounded-2xl p-5 flex flex-col justify-between shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded bg-zinc-950 text-white font-black text-[11px]">
                  {d.packageLpa}
                </span>
                <Briefcase className="w-4 h-4 text-zinc-500" />
              </div>

              <h3 className="text-base font-extrabold text-zinc-950 mt-3">{d.company}</h3>
              <p className="text-xs text-zinc-700 font-semibold mt-0.5">{d.role}</p>

              <div className="mt-4 pt-3 border-t border-zinc-200 space-y-1 text-xs text-zinc-600">
                <p>Branches: <span className="text-zinc-950 font-bold">{d.eligibleDept}</span></p>
                <p>Min CGPA: <span className="text-zinc-950 font-bold">{d.minCgpa}</span></p>
                <p>Drive Date: <span className="text-zinc-800 font-semibold">{d.date}</span></p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-zinc-200 flex items-center justify-between text-xs">
              <span className="text-zinc-600 font-medium">Registered Students</span>
              <span className="font-black text-zinc-950">{d.applicants}</span>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-zinc-950/60 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-zinc-300 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-sm font-extrabold text-zinc-950">New Placement Drive</h3>
              <button onClick={() => setModalOpen(false)} className="text-zinc-500 hover:text-zinc-950">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddDrive} className="space-y-3 mt-4">
              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">Company Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Infosys / Metacube"
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Job Role</label>
                  <input
                    type="text"
                    required
                    placeholder="Software Developer"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">CTC Package</label>
                  <input
                    type="text"
                    placeholder="7.5 LPA"
                    value={form.packageLpa}
                    onChange={(e) => setForm({ ...form, packageLpa: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Branches</label>
                  <input
                    type="text"
                    value={form.eligibleDept}
                    onChange={(e) => setForm({ ...form, eligibleDept: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Min CGPA</label>
                  <input
                    type="text"
                    value={form.minCgpa}
                    onChange={(e) => setForm({ ...form, minCgpa: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Date</label>
                  <input
                    type="text"
                    placeholder="15 Dec 2026"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs text-zinc-950 outline-none"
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
                  Publish Drive
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}