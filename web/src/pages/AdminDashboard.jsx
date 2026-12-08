import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import OverviewPanel from '../components/OverviewPanel';
import StudentsPanel from '../components/StudentsPanel';
import FacultyPanel from '../components/FacultyPanel';
import ParentsPanel from '../components/ParentsPanel';
import AttendancePanel from '../components/AttendancePanel';
import TimetablePanel from '../components/TimetablePanel';
import AcademicsPanel from '../components/AcademicsPanel';
import FeesPanel from '../components/FeesPanel';
import PlacementsPanel from '../components/PlacementsPanel';
import WelfarePanel from '../components/WelfarePanel';
import AnnouncementsPanel from '../components/AnnouncementsPanel';

const TAB_TITLES = {
  overview: { title: 'Executive Overview', subtitle: 'Techno India NJR Institute of Technology • Campus Telemetry' },
  students: { title: 'Students Directory', subtitle: 'Manage student enrollments, batches, and section transfers' },
  faculty: { title: 'Faculty & Subject Allocations', subtitle: 'Assign RTU theory, lab, and training courses to faculty' },
  parents: { title: 'Parents & Guardians Directory', subtitle: 'Manage linked parent accounts and emergency contacts' },
  attendance: { title: 'Attendance Session Logs', subtitle: 'Monitor daily attendance punches across departments' },
  timetable: { title: 'Master Class Timetable', subtitle: 'Department, semester, and section-wise lecture schedules' },
  academics: { title: 'Academics & Examination Results', subtitle: 'RTU semester SGPA/CGPA records and midterm evaluations' },
  fees: { title: 'Fees & Financial Ledger', subtitle: 'Track tuition fee collections, receipts, and pending dues' },
  placements: { title: 'Training & Placement Cell', subtitle: 'Campus recruitment drives and student eligibility tracking' },
  welfare: { title: 'Student Welfare & Grievances', subtitle: 'Certificates, transport requests, and campus support tickets' },
  announcements: { title: 'Institutional Announcements', subtitle: 'Broadcast official circulars to students, faculty, and parents' },
};

export default function AdminDashboard({ admin, onLogout }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentHeader = TAB_TITLES[activeTab] || TAB_TITLES.overview;

  return (
    <div className="min-h-screen bg-[#f5f4f0] text-zinc-950 flex selection:bg-zinc-950 selection:text-white">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={onLogout}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-8 border-b border-zinc-300 bg-[#f5f4f0]/95 backdrop-blur flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-zinc-300 bg-white text-zinc-800 hover:text-zinc-950"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-zinc-950 truncate">
                {currentHeader.title}
              </h1>
              <p className="text-[11px] font-medium text-zinc-600 truncate hidden sm:block">
                {currentHeader.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-extrabold text-zinc-950">
                {admin?.name || 'System Administrator'}
              </p>
              <p className="text-[10px] font-mono text-zinc-600">
                {admin?.email || 'admin@technonjr.org'}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-zinc-950 text-white font-black text-xs flex items-center justify-center">
              AD
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && <OverviewPanel onNavigate={(tab) => setActiveTab(tab)} />}
          {activeTab === 'students' && <StudentsPanel />}
          {activeTab === 'faculty' && <FacultyPanel />}
          {activeTab === 'parents' && <ParentsPanel />}
          {activeTab === 'attendance' && <AttendancePanel />}
          {activeTab === 'timetable' && <TimetablePanel />}
          {activeTab === 'academics' && <AcademicsPanel />}
          {activeTab === 'fees' && <FeesPanel />}
          {activeTab === 'placements' && <PlacementsPanel />}
          {activeTab === 'welfare' && <WelfarePanel />}
          {activeTab === 'announcements' && <AnnouncementsPanel />}
        </main>
      </div>
    </div>
  );
}