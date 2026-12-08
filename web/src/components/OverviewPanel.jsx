import React from 'react';
import {
  GraduationCap,
  Users,
  ClipboardCheck,
  BookOpen,
  ArrowUpRight,
  Clock,
} from 'lucide-react';

const STATS = [
  {
    label: 'Total Enrolled Students',
    value: '1,420',
    sub: 'CSE, ECE, CE, ME • 2025–29',
    icon: GraduationCap,
  },
  {
    label: 'Active Faculty Members',
    value: '84',
    sub: 'Across 4 Engineering Departments',
    icon: Users,
  },
  {
    label: 'Today Aggregate Attendance',
    value: '82.4%',
    sub: '42 Active Sessions Logged',
    icon: ClipboardCheck,
  },
  {
    label: 'RTU Detention Risk (<75%)',
    value: '68',
    sub: 'Students Flagged for Review',
    icon: BookOpen,
  },
];

const DEPT_SUMMARY = [
  { code: 'CSE', name: 'Computer Science & Engineering', students: 540, sessions: 18, attendance: '85.1%' },
  { code: 'ECE', name: 'Electronics & Communication', students: 320, sessions: 10, attendance: '81.6%' },
  { code: 'ME', name: 'Mechanical Engineering', students: 290, sessions: 8, attendance: '79.2%' },
  { code: 'CE', name: 'Civil Engineering', students: 270, sessions: 6, attendance: '80.8%' },
];

const RECENT_ACTIVITY = [
  { id: 1, title: 'CS301 — Data Structures & Algorithms', meta: 'Dr. Vikram Rathore • CSE Sem 3 Sec A (54/60)', time: '12 mins ago' },
  { id: 2, title: 'CS302 — Object Oriented Programming', meta: 'Dr. Neeraj Jain • CSE Sem 1 Sec B (54/60)', time: '34 mins ago' },
  { id: 3, title: 'Circular: RTU Exam Form & 75% Attendance', meta: 'Broadcasted to All Departments • Students', time: '2 hours ago' },
  { id: 4, title: 'EC302 — Digital Electronics Lab', meta: 'Prof. R. K. Sharma • ECE Sem 3 Sec A (28/30 Present)', time: '5 hours ago' },
];

export default function OverviewPanel({ onNavigate }) {
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {STATS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white border border-zinc-300 hover:border-zinc-950 rounded-2xl p-5 transition shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  {item.label}
                </span>
                <div className="w-8 h-8 rounded-lg bg-[#f5f4f0] border border-zinc-300 flex items-center justify-center text-zinc-950">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-zinc-950 mt-3 tracking-tight">
                {item.value}
              </p>
              <p className="text-xs font-medium text-zinc-600 mt-1">{item.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Department Matrix + Live Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-zinc-300 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-extrabold text-zinc-950">
                Departmental Academic Matrix
              </h2>
              <p className="text-xs text-zinc-600">
                RTU Affiliated Branches • Student strength & attendance standing
              </p>
            </div>
            <button
              onClick={() => onNavigate('students')}
              className="text-xs font-extrabold text-zinc-950 bg-[#f5f4f0] border border-zinc-300 hover:bg-zinc-950 hover:text-white px-3 py-1.5 rounded-lg flex items-center gap-1 transition cursor-pointer"
            >
              <span>Directory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-300 text-[11px] font-extrabold uppercase tracking-wider text-zinc-600">
                  <th className="py-3 px-2">Dept</th>
                  <th className="py-3 px-2">Branch Name</th>
                  <th className="py-3 px-2">Students</th>
                  <th className="py-3 px-2">Sessions</th>
                  <th className="py-3 px-2 text-right">Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 text-xs">
                {DEPT_SUMMARY.map((d) => (
                  <tr key={d.code} className="hover:bg-[#f5f4f0] transition">
                    <td className="py-3.5 px-2 font-black text-zinc-950">{d.code}</td>
                    <td className="py-3.5 px-2 text-zinc-800 font-semibold">{d.name}</td>
                    <td className="py-3.5 px-2 text-zinc-950 font-extrabold">{d.students}</td>
                    <td className="py-3.5 px-2 text-zinc-600 font-semibold">{d.sessions}</td>
                    <td className="py-3.5 px-2 text-right">
                      <span className="px-2.5 py-1 rounded-md bg-zinc-950 text-white font-extrabold text-[11px]">
                        {d.attendance}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-zinc-300 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div>
            <h2 className="text-sm font-extrabold text-zinc-950 mb-1">
              Recent Campus Logs
            </h2>
            <p className="text-xs text-zinc-600 mb-4">
              Latest ERP session and portal events
            </p>

            <div className="space-y-3">
              {RECENT_ACTIVITY.map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl bg-[#f5f4f0] border border-zinc-300"
                >
                  <p className="text-xs font-extrabold text-zinc-950">{act.title}</p>
                  <p className="text-[11px] font-medium text-zinc-700 mt-1">{act.meta}</p>
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500 mt-1.5">
                    <Clock className="w-3 h-3" />
                    <span>{act.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => onNavigate('attendance')}
            className="w-full mt-4 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-xs font-extrabold text-white transition cursor-pointer"
          >
            Inspect All Attendance Logs
          </button>
        </div>
      </div>
    </div>
  );
}