import React from 'react';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  UserCheck,
  ClipboardCheck,
  CalendarDays,
  Award,
  Wallet,
  Briefcase,
  LifeBuoy,
  Megaphone,
  LogOut,
  X,
} from 'lucide-react';
import { APP_META } from '../config/apiConfig';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Students Directory', icon: GraduationCap },
  { id: 'faculty', label: 'Faculty & Allocations', icon: Users },
  { id: 'parents', label: 'Parents & Guardians', icon: UserCheck },
  { id: 'attendance', label: 'Attendance Logs', icon: ClipboardCheck },
  { id: 'timetable', label: 'Class Timetable', icon: CalendarDays },
  { id: 'academics', label: 'Academics & Marks', icon: Award },
  { id: 'fees', label: 'Fees & Ledger', icon: Wallet },
  { id: 'placements', label: 'Placements (T&P)', icon: Briefcase },
  { id: 'welfare', label: 'Student Welfare', icon: LifeBuoy },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
];

export default function Sidebar({
  activeTab,
  setActiveTab,
  onLogout,
  mobileOpen,
  setMobileOpen,
}) {
  const handleSelect = (id) => {
    setActiveTab(id);
    if (setMobileOpen) setMobileOpen(false);
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-zinc-950/50 z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#eae8e1] border-r border-zinc-300 flex flex-col justify-between transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-16 px-5 border-b border-zinc-300 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-zinc-950 text-white font-black text-sm flex items-center justify-center">
                IIM
              </div>
              <div>
                <p className="text-sm font-extrabold text-zinc-950 leading-none">
                  Techno NJR
                </p>
                <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider mt-1">
                  Admin Console
                </p>
              </div>
            </div>
            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden text-zinc-600 hover:text-zinc-950 p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto flex-1">
            <p className="px-3 pt-1 pb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-zinc-500">
              ERP Modules
            </p>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-zinc-950 text-white shadow-sm'
                      : 'text-zinc-700 hover:text-zinc-950 hover:bg-zinc-300/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-zinc-300 space-y-3 shrink-0">
          <div className="bg-white border border-zinc-300 rounded-xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Campus Node
            </p>
            <p className="text-xs font-extrabold text-zinc-950 mt-0.5 truncate">
              {APP_META.institution}
            </p>
            <p className="text-[10px] text-zinc-600 mt-0.5">
              {APP_META.location}
            </p>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-950 hover:text-white text-zinc-900 text-xs font-extrabold transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out Console</span>
          </button>
        </div>
      </aside>
    </>
  );
}