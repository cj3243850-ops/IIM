import React, { useState } from 'react';
import { Send, Trash2 } from 'lucide-react';

const INITIAL_NOTICES = [
  {
    id: 1,
    title: 'RTU End-Term Exam Form & 75% Attendance Eligibility',
    content:
      'All B.Tech students must ensure a minimum of 75% aggregate attendance before university examination form verification.',
    audience: 'STUDENTS',
    dept: 'ALL',
    postedAt: 'Today, 10:30 AM',
  },
  {
    id: 2,
    title: 'Midterm-II Answer Sheet Evaluation Submission',
    content:
      'All faculty members are requested to upload evaluated Midterm-II marks on the portal by Friday 5:00 PM.',
    audience: 'FACULTY',
    dept: 'ALL',
    postedAt: 'Yesterday, 04:15 PM',
  },
];

export default function AnnouncementsPanel() {
  const [notices, setNotices] = useState(INITIAL_NOTICES);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState('ALL');
  const [dept, setDept] = useState('ALL');

  const handlePublish = (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setNotices((prev) => [
      {
        id: Date.now(),
        title: title.trim(),
        content: content.trim(),
        audience,
        dept,
        postedAt: 'Just now',
      },
      ...prev,
    ]);

    setTitle('');
    setContent('');
  };

  const handleDelete = (id) => {
    setNotices((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="bg-white border border-zinc-300 rounded-2xl p-5 h-fit shadow-xs">
        <h2 className="text-sm font-extrabold text-zinc-950 mb-1">
          Broadcast Official Notice
        </h2>
        <p className="text-xs text-zinc-600 mb-4">
          Publish circulars across Student, Parent & Faculty portals
        </p>

        <form onSubmit={handlePublish} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-bold text-zinc-700 mb-1">
              Notice Headline
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Holiday Notice / Lab Schedule Update"
              className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-950 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                Target Audience
              </label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
              >
                <option value="ALL">All Portals</option>
                <option value="STUDENTS">Students Only</option>
                <option value="FACULTY">Faculty Only</option>
                <option value="PARENTS">Parents Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                Department
              </label>
              <select
                value={dept}
                onChange={(e) => setDept(e.target.value)}
                className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 rounded-xl px-3 py-2 text-xs font-bold text-zinc-950 outline-none"
              >
                <option value="ALL">All Departments</option>
                <option value="CSE">CSE</option>
                <option value="ECE">ECE</option>
                <option value="ME">ME</option>
                <option value="CE">CE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-zinc-700 mb-1">
              Message Details
            </label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write circular details..."
              className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl p-3 text-xs font-medium text-zinc-950 outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-zinc-950 text-white hover:bg-zinc-800 font-extrabold text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publish Circular</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-2 space-y-3">
        {notices.map((n) => (
          <div
            key={n.id}
            className="bg-white border border-zinc-300 rounded-2xl p-5 flex items-start justify-between gap-4 shadow-xs"
          >
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-zinc-950 text-white text-[10px] font-black">
                  {n.audience}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#f5f4f0] border border-zinc-300 text-zinc-800 text-[10px] font-extrabold">
                  DEPT: {n.dept}
                </span>
                <span className="text-[11px] font-medium text-zinc-500">{n.postedAt}</span>
              </div>

              <h3 className="text-sm font-extrabold text-zinc-950 mt-2">
                {n.title}
              </h3>
              <p className="text-xs text-zinc-700 leading-relaxed mt-1">
                {n.content}
              </p>
            </div>

            <button
              onClick={() => handleDelete(n.id)}
              title="Delete Notice"
              className="p-2 rounded-xl text-zinc-500 hover:text-zinc-950 hover:bg-[#f5f4f0] transition cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}