import React, { useState } from 'react';
import { Plus, Clock, MapPin, X } from 'lucide-react';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

const INITIAL_SLOTS = [
  { id: 1, day: 'MONDAY', start: '09:30', end: '10:30', code: 'CS301', subject: 'Data Structures & Algorithms', faculty: 'Dr. Vikram Rathore', room: 'LH-204', dept: 'CSE', sem: 3, section: 'A', type: 'RTU_THEORY' },
  { id: 2, day: 'MONDAY', start: '10:30', end: '11:30', code: 'CS303', subject: 'Software Engineering', faculty: 'Prof. Ananya Sharma', room: 'LH-204', dept: 'CSE', sem: 3, section: 'A', type: 'RTU_THEORY' },
  { id: 3, day: 'MONDAY', start: '12:30', end: '14:30', code: 'CS305', subject: 'DSA Programming Lab', faculty: 'Dr. Vikram Rathore', room: 'Lab-3 (Block B)', dept: 'CSE', sem: 3, section: 'A', type: 'LAB' },
  { id: 4, day: 'TUESDAY', start: '09:30', end: '10:30', code: 'CS302', subject: 'Object Oriented Programming', faculty: 'Prof. Rohan Kulkarni', room: 'LH-204', dept: 'CSE', sem: 3, section: 'A', type: 'RTU_THEORY' },
  { id: 5, day: 'WEDNESDAY', start: '11:30', end: '12:30', code: 'TR301', subject: 'Competitive Coding & Aptitude', faculty: 'T&P Cell', room: 'Seminar Hall 1', dept: 'CSE', sem: 3, section: 'A', type: 'TRAINING' },
];

export default function TimetablePanel() {
  const [slots, setSlots] = useState(INITIAL_SLOTS);
  const [selectedDay, setSelectedDay] = useState('MONDAY');
  const [deptFilter, setDeptFilter] = useState('CSE');
  const [sectionFilter, setSectionFilter] = useState('A');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    day: 'MONDAY',
    start: '09:30',
    end: '10:30',
    code: '',
    subject: '',
    faculty: '',
    room: '',
    dept: 'CSE',
    sem: '3',
    section: 'A',
    type: 'RTU_THEORY',
  });

  const visibleSlots = slots.filter(
    (s) => s.day === selectedDay && s.dept === deptFilter && s.section === sectionFilter
  );

  const handleAddSlot = (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.subject.trim()) return;
    setSlots((prev) => [
      ...prev,
      {
        id: Date.now(),
        day: form.day,
        start: form.start,
        end: form.end,
        code: form.code.trim().toUpperCase(),
        subject: form.subject.trim(),
        faculty: form.faculty.trim() || 'Department Faculty',
        room: form.room.trim() || 'LH-101',
        dept: form.dept,
        sem: Number(form.sem) || 3,
        section: form.section.trim().toUpperCase() || 'A',
        type: form.type,
      },
    ]);
    setSelectedDay(form.day);
    setDeptFilter(form.dept);
    setSectionFilter(form.section.trim().toUpperCase() || 'A');
    setForm({ ...form, code: '', subject: '', faculty: '', room: '' });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-zinc-300 rounded-2xl p-4 flex flex-col lg:flex-row gap-3 justify-between lg:items-center shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {['CSE', 'ECE', 'ME', 'CE'].map((d) => (
            <button
              key={d}
              onClick={() => setDeptFilter(d)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                deptFilter === d
                  ? 'bg-zinc-950 text-white border-zinc-950'
                  : 'bg-[#f5f4f0] text-zinc-700 border-zinc-300 hover:text-zinc-950'
              }`}
            >
              {d}
            </button>
          ))}

          <span className="text-zinc-300 mx-1">|</span>

          {['A', 'B', 'C'].map((sec) => (
            <button
              key={sec}
              onClick={() => setSectionFilter(sec)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                sectionFilter === sec
                  ? 'bg-zinc-950 text-white border-zinc-950'
                  : 'bg-[#f5f4f0] text-zinc-700 border-zinc-300 hover:text-zinc-950'
              }`}
            >
              Sec {sec}
            </button>
          ))}
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="bg-zinc-950 text-white hover:bg-zinc-800 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Lecture Slot</span>
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {DAYS.map((day) => (
          <button
            key={day}
            onClick={() => setSelectedDay(day)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition shrink-0 cursor-pointer ${
              selectedDay === day
                ? 'bg-zinc-950 text-white border-zinc-950'
                : 'bg-white text-zinc-700 border-zinc-300 hover:text-zinc-950'
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      {visibleSlots.length === 0 ? (
        <div className="bg-white border border-zinc-300 rounded-2xl p-10 text-center">
          <p className="text-sm font-bold text-zinc-600">
            No lectures scheduled for {deptFilter} Sec {sectionFilter} on {selectedDay}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleSlots.map((slot) => (
            <div
              key={slot.id}
              className="bg-white border border-zinc-300 rounded-2xl p-5 flex flex-col justify-between shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-zinc-950 text-white font-mono font-black text-[11px]">
                    {slot.code}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#f5f4f0] border border-zinc-300 text-[10px] font-extrabold text-zinc-700">
                    {slot.type}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-zinc-950 mt-3">
                  {slot.subject}
                </h3>
                <p className="text-xs text-zinc-600 mt-1">
                  Faculty: <span className="text-zinc-950 font-bold">{slot.faculty}</span>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-200 flex items-center justify-between text-xs text-zinc-600">
                <span className="flex items-center gap-1.5 font-mono font-bold text-zinc-950">
                  <Clock className="w-3.5 h-3.5 text-zinc-600" />
                  {slot.start} – {slot.end}
                </span>
                <span className="flex items-center gap-1 font-semibold">
                  <MapPin className="w-3.5 h-3.5" />
                  {slot.room}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-zinc-950/60 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-zinc-300 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-sm font-extrabold text-zinc-950">Schedule Lecture Slot</h3>
              <button onClick={() => setModalOpen(false)} className="text-zinc-500 hover:text-zinc-950">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSlot} className="space-y-3 mt-4">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Day</label>
                  <select
                    value={form.day}
                    onChange={(e) => setForm({ ...form, day: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs font-bold text-zinc-950 outline-none"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Start</label>
                  <input
                    type="time"
                    value={form.start}
                    onChange={(e) => setForm({ ...form, start: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs font-bold text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">End</label>
                  <input
                    type="time"
                    value={form.end}
                    onChange={(e) => setForm({ ...form, end: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs font-bold text-zinc-950 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Subject Code</label>
                  <input
                    type="text"
                    required
                    placeholder="CS304"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-medium text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Course Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-2.5 py-2 text-xs font-bold text-zinc-950 outline-none"
                  >
                    <option value="RTU_THEORY">RTU_THEORY</option>
                    <option value="LAB">LAB</option>
                    <option value="TRAINING">TRAINING</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">Subject Name</label>
                <input
                  type="text"
                  required
                  placeholder="Operating Systems"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-medium text-zinc-950 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Faculty Name</label>
                  <input
                    type="text"
                    placeholder="Dr. Vikram Rathore"
                    value={form.faculty}
                    onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-medium text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Room / Lab</label>
                  <input
                    type="text"
                    placeholder="LH-204"
                    value={form.room}
                    onChange={(e) => setForm({ ...form, room: e.target.value })}
                    className="w-full bg-[#f5f4f0] border border-zinc-300 rounded-xl px-3 py-2 text-xs font-medium text-zinc-950 outline-none"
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
                  Save Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}