export const INITIAL_EXTRA_DATA = {
  notifications: [
    {
      id: "ntf_01",
      title: "Semester 3 Practical & Viva Schedule",
      message:
        "DSA, OOP, and DBMS lab viva slots for Sem 3 Sec A are published. Report to CS-LAB-2 15 minutes early with lab records.",
      sender: "Academic Cell",
      date: "Dec 16, 2026",
      readByUserIds: ["USR_STU_102"],
    },
    {
      id: "ntf_02",
      title: "Fee Clearance Reminder Before Dec 28",
      message:
        "Pending tuition fee installments for Sem 3 must be cleared by Dec 28, 2026 to avoid late fee charges.",
      sender: "Accounts Office",
      date: "Dec 12, 2026",
      readByUserIds: [],
    },
    {
      id: "ntf_03",
      title: "DBMS Lab Record Submission Open",
      message:
        "Submit normalized ER diagrams and SQL query logs for all 10 lab exercises before Dec 19, 2026.",
      sender: "Dr. P. Deshmukh",
      date: "Dec 05, 2026",
      readByUserIds: ["USR_STU_101"],
    },
    {
      id: "ntf_04",
      title: "OS Scheduling Assignment #3",
      message:
        "CPU scheduling and deadlock simulation assignment uploaded on portal. Deadline is Nov 30, 2026.",
      sender: "Prof. A. Saxena",
      date: "Nov 22, 2026",
      readByUserIds: ["USR_STU_101", "USR_STU_104"],
    },
    {
      id: "ntf_05",
      title: "Mathematics Quiz #2 Marks Published",
      message:
        "Laplace Transform & Differential Equations quiz marks are updated in your Academic tab.",
      sender: "Dr. M. Kulkarni",
      date: "Nov 18, 2026",
      readByUserIds: ["USR_STU_101"],
    },
    {
      id: "ntf_06",
      title: "Mid-Term Evaluation Completed",
      message:
        "Mid-semester exam evaluations for Sem 3 (Oct 12–18) have been finalized and verified.",
      sender: "Exam Controller",
      date: "Oct 26, 2026",
      readByUserIds: ["USR_STU_101", "USR_STU_102", "USR_STU_103", "USR_STU_104"],
    },
    {
      id: "ntf_07",
      title: "75% Attendance Advisory",
      message:
        "Monthly attendance summary from Aug to Sep is posted. Maintain at least 75% across all subjects.",
      sender: "Dean Academics",
      date: "Oct 03, 2026",
      readByUserIds: [],
    },
    {
      id: "ntf_08",
      title: "Sem 3 Classes & Lab Timings Commenced",
      message:
        "Regular Sem 3 classes and lab batches for CS301–CS304 and MA301 started on Aug 18, 2026.",
      sender: "IMMS Admin",
      date: "Aug 18, 2026",
      readByUserIds: ["USR_STU_101", "USR_STU_102", "USR_STU_103", "USR_STU_104"],
    },
  ],
};

export function getNotificationsForUser(extraStore, user) {
  const list = Array.isArray(extraStore?.notifications)
    ? extraStore.notifications
    : Array.isArray(extraStore?.items)
    ? extraStore.items
    : [];
  if (!user) return list;
  return list.filter((n) => {
    if (!Array.isArray(n?.targetUserIds) || n.targetUserIds.length === 0) {
      return true;
    }
    return n.targetUserIds.includes(user.id);
  });
}