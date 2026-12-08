import React, { useState } from 'react';
import { Search, Phone, Mail, Plus, X } from 'lucide-react';

const INITIAL_PARENTS = [
  { id: 'PAR-01', parentName: 'Rajesh Joshi', relation: 'Father', phone: '+91 98290 44120', email: 'rajesh.joshi@gmail.com', wardRoll: '25CSA08', wardName: 'Chetan Joshi', wardDept: 'CSE • Sem 3' },
  { id: 'PAR-02', parentName: 'Suresh Sharma', relation: 'Father', phone: '+91 94141 78210', email: 's.sharma.udr@gmail.com', wardRoll: '25CSA00', wardName: 'Aarav Sharma', wardDept: 'CSE • Sem 3' },
  { id: 'PAR-03', parentName: 'Meena Verma', relation: 'Mother', phone: '+91 99283 11904', email: 'meenaverma74@gmail.com', wardRoll: '25CSA09', wardName: 'Rohan Verma', wardDept: 'CSE • Sem 3' },
  { id: 'PAR-04', parentName: 'Mahendra Singh', relation: 'Father', phone: '+91 98281 55390', email: 'msingh.ece@gmail.com', wardRoll: '25ECA02', wardName: 'Kunal Singh', wardDept: 'ECE • Sem 3' },
];

export default function ParentsPanel() {
  const [parents, setParents] = useState(INITIAL_PARENTS);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    parentName: '',
    relation: 'Father',
    phone: '',
    email: '',
    wardRoll: '',
    wardName: '',
  });

  const filtered = parents.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.parentName.toLowerCase().includes(q) ||
      p.wardRoll.toLowerCase().includes(q) ||
      p.wardName.toLowerCase().includes(q) ||
      p.phone.includes(q)
    );
  });

  const handleLinkParent = (e) => {
    e.preventDefault();
    if (!form.parentName.trim() || !form.wardRoll.trim()) return;
    setParents((prev) => [
      {
        id: `PAR-0${prev.length + 1}`,
        parentName: form.parentName.trim(),
        relation: form.relation,
        phone: form.phone.trim() || '+91 90000 00000',
        email: form.email.trim() || 'parent@technonjr.org',
        wardRoll: form.wardRoll.trim().toUpperCase(),
        wardName: form.wardName.trim() || 'Enrolled Student',
        wardDept: 'CSE • Sem 3',
      },
      ...prev,
    ]);
    setForm({ parentName: '', relation: 'Father', phone: '', email: '', wardRoll: '', wardName: '' });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 justify-between sm:items-center shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Parent Name, Phone, or Ward Roll Number..."
            className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-zinc-950 placeholder-zinc-500 outline-none"
          />
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="bg-zinc-950 text-white hover:bg-zinc-800 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Link Guardian Account</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((p) => (
          <div
            key={p.id}
            className="bg-white border border-zinc-300 rounded-2xl p-5 flex items-start justify-between gap-3 shadow-xs"
          >
            <div>
              <span className="px-2 py-0.5 rounded bg-[#f5f4f0] border border-zinc-300 text-[10px] font-extrabold text-zinc-800">
                {p.relation} • {p.id}
              </span>
              <h3 className="text-base font-extrabold text-zinc-950 mt-2">
                {p.parentName}
              </h3>
              <div className="mt-2 space-y-1 text-xs text-zinc-600">
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-zinc-500" />
                  <span className="text-zinc-950 font-mono font-bold">{p.phone}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{p.email}</span>
                </p>
              </div>
            </div>

            <div className="bg-[#f5f4f0] border border-zinc-300 rounded-xl p-3 text-right shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Linked Ward
              </p>
              <p className="text-xs font-extrabold text-zinc-950 mt-0.5">{p.wardName}</p>
              <p className="text-[11px] font-mono font-bold text-zinc-700">{p.wardRoll}</p>
              <p className="text-[10px] text-zinc-600 mt-0.5">{p.wardDept}</p>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-zinc-950/60 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-zinc-300 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-sm font-extrabold text-zinc-950">Link Parent / Guardian</h3>
              <button onClick={() => setModalOpen(false)} className="text-zinc-500 hover:text-zinc-950">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLinkParent} className="space-y-3 mt-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Guardian Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rakesh Gupta"
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Relation</label>
                  <select
                    value={form.relation}
                    onChange={(e) => setForm({ ...form, relation: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs font-bold text-zinc-950 outline-none"
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Guardian">Guardian</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Mobile Number</label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98290 XXXXX"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="parent@gmail.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Ward Roll No.</label>
                  <input
                    type="text"
                    required
                    placeholder="25CSA12"
                    value={form.wardRoll}
                    onChange={(e) => setForm({ ...form, wardRoll: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Ward Name</label>
                  <input
                    type="text"
                    placeholder="Student Name"
                    value={form.wardName}
                    onChange={(e) => setForm({ ...form, wardName: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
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
                  Link Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}