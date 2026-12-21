function buildStudentRecord({
  userId,
  rollNo,
  semester = "Sem 3",
  section = "A",
  cgpa,
  sgpa,
  pendingAmount,
  paidAmount,
  totalFee = 85000,
  subjectStats,
  recentPattern,
  examScores,
}) {
  const subjects = [
    {
      id: `${userId}_sub_dsa`,
      name: "Data Structures & Algorithms",
      code: "CS301",
      attended: subjectStats.dsa.attended,
      total: subjectStats.dsa.total,
    },
    {
      id: `${userId}_sub_oop`,
      name: "Object Oriented Programming",
      code: "CS302",
      attended: subjectStats.oop.attended,
      total: subjectStats.oop.total,
    },
    {
      id: `${userId}_sub_math`,
      name: "Engineering Mathematics",
      code: "MA301",
      attended: subjectStats.math.attended,
      total: subjectStats.math.total,
    },
    {
      id: `${userId}_sub_os`,
      name: "Operating Systems",
      code: "CS303",
      attended: subjectStats.os.attended,
      total: subjectStats.os.total,
    },
    {
      id: `${userId}_sub_dbms`,
      name: "Database Management",
      code: "CS304",
      attended: subjectStats.dbms.attended,
      total: subjectStats.dbms.total,
    },
  ].map((s) => ({
    ...s,
    percentage: Math.round((s.attended / s.total) * 100),
  }));

  const overallPercentage = Math.round(
    subjects.reduce((acc, s) => acc + s.percentage, 0) / subjects.length
  );

  // 24 logged sessions spanning ~4 months (Aug 18, 2026 -> Dec 17, 2026)
  const dates = [
    "Dec 17", "Dec 16", "Dec 15", "Dec 14", "Dec 12", "Dec 11",
    "Dec 09", "Dec 07", "Dec 04", "Dec 01", "Nov 27", "Nov 24",
    "Nov 19", "Nov 16", "Nov 11", "Nov 06", "Oct 29", "Oct 22",
    "Oct 14", "Oct 05", "Sep 24", "Sep 14", "Sep 03", "Aug 20",
  ];
  const subjShorts = ["DSA", "OOP", "Math", "OS", "DBMS"];

  const history = dates.map((date, idx) => {
    const code = recentPattern[idx % recentPattern.length] || "P";
    const status = code === "A" ? "Absent" : code === "L" ? "Late" : "Present";
    return {
      id: `${userId}_hist_${idx + 1}`,
      status,
      subject: subjShorts[idx % subjShorts.length],
      date,
    };
  });

  const exams = [
    {
      id: `${userId}_ex_1`,
      subject: "Data Structures & Algorithms",
      type: "Mid-Term",
      marks: examScores.dsaMid,
      maxMarks: 30,
      date: "Oct 12, 2026",
    },
    {
      id: `${userId}_ex_2`,
      subject: "Data Structures & Algorithms",
      type: "Lab",
      marks: examScores.dsaLab,
      maxMarks: 25,
      date: "Nov 28, 2026",
    },
    {
      id: `${userId}_ex_3`,
      subject: "Object Oriented Programming",
      type: "Mid-Term",
      marks: examScores.oopMid,
      maxMarks: 30,
      date: "Oct 14, 2026",
    },
    {
      id: `${userId}_ex_4`,
      subject: "Object Oriented Programming",
      type: "Quiz",
      marks: examScores.oopQuiz,
      maxMarks: 20,
      date: "Nov 09, 2026",
    },
    {
      id: `${userId}_ex_5`,
      subject: "Engineering Mathematics",
      type: "Mid-Term",
      marks: examScores.mathMid,
      maxMarks: 30,
      date: "Oct 15, 2026",
    },
    {
      id: `${userId}_ex_6`,
      subject: "Engineering Mathematics",
      type: "Quiz",
      marks: examScores.mathQuiz,
      maxMarks: 20,
      date: "Nov 18, 2026",
    },
    {
      id: `${userId}_ex_7`,
      subject: "Operating Systems",
      type: "Mid-Term",
      marks: examScores.osMid,
      maxMarks: 30,
      date: "Oct 17, 2026",
    },
    {
      id: `${userId}_ex_8`,
      subject: "Database Management",
      type: "Lab",
      marks: examScores.dbmsLab,
      maxMarks: 25,
      date: "Dec 05, 2026",
    },
  ];

  const timetable = [
    {
      id: `${userId}_tt_1`,
      day: "Monday",
      time: "09:00 AM - 10:00 AM",
      subject: "Data Structures & Algorithms",
      room: "LH-201",
      faculty: "Dr. R. K. Tiwari",
    },
    {
      id: `${userId}_tt_2`,
      day: "Monday",
      time: "10:15 AM - 11:15 AM",
      subject: "Object Oriented Programming",
      room: "LH-204",
      faculty: "Prof. S. Nair",
    },
    {
      id: `${userId}_tt_3`,
      day: "Tuesday",
      time: "09:00 AM - 10:00 AM",
      subject: "Engineering Mathematics",
      room: "LH-105",
      faculty: "Dr. M. Kulkarni",
    },
    {
      id: `${userId}_tt_4`,
      day: "Tuesday",
      time: "11:30 AM - 01:00 PM",
      subject: "DSA & OOP Lab",
      room: "CS-LAB-2",
      faculty: "Prof. S. Nair",
    },
    {
      id: `${userId}_tt_5`,
      day: "Wednesday",
      time: "10:15 AM - 11:15 AM",
      subject: "Operating Systems",
      room: "LH-202",
      faculty: "Prof. A. Saxena",
    },
    {
      id: `${userId}_tt_6`,
      day: "Thursday",
      time: "09:00 AM - 10:00 AM",
      subject: "Database Management",
      room: "LH-203",
      faculty: "Dr. P. Deshmukh",
    },
    {
      id: `${userId}_tt_7`,
      day: "Friday",
      time: "11:00 AM - 12:00 PM",
      subject: "Operating Systems",
      room: "LH-202",
      faculty: "Prof. A. Saxena",
    },
    {
      id: `${userId}_tt_8`,
      day: "Saturday",
      time: "10:00 AM - 11:30 AM",
      subject: "DBMS & SQL Lab",
      room: "CS-LAB-1",
      faculty: "Dr. P. Deshmukh",
    },
  ];

  return {
    userId,
    rollNo,
    semester,
    section,
    attendance: {
      overallPercentage,
      subjects,
      history,
    },
    academics: {
      cgpa,
      sgpa,
      exams,
    },
    timetable,
    feeSummary: {
      totalFee,
      paidAmount,
      pendingAmount,
      dueDate: "2026-12-28",
      status: pendingAmount === 0 ? "Cleared" : "Pending",
    },
  };
}

export const INITIAL_CAMPUS_DATA = {
  studentsByUserId: {
    USR_STU_101: buildStudentRecord({
      userId: "USR_STU_101",
      rollNo: "25ETCCS101",
      semester: "Sem 3",
      section: "A",
      cgpa: 8.8,
      sgpa: 9.0,
      paidAmount: 70000,
      pendingAmount: 15000,
      recentPattern: ["P", "P", "L", "P", "A", "P", "P", "P", "L", "P", "P", "A"],
      subjectStats: {
        dsa: { attended: 36, total: 40 },
        oop: { attended: 31, total: 36 },
        math: { attended: 34, total: 38 },
        os: { attended: 26, total: 34 },
        dbms: { attended: 29, total: 34 },
      },
      examScores: {
        dsaMid: 26,
        dsaLab: 23,
        oopMid: 25,
        oopQuiz: 18,
        mathMid: 27,
        mathQuiz: 17,
        osMid: 22,
        dbmsLab: 22,
      },
    }),
    USR_STU_102: buildStudentRecord({
      userId: "USR_STU_102",
      rollNo: "25ETCCS102",
      semester: "Sem 3",
      section: "A",
      cgpa: 9.2,
      sgpa: 9.4,
      paidAmount: 85000,
      pendingAmount: 0,
      recentPattern: ["P", "P", "P", "P", "P", "L", "P", "P", "P", "P", "A", "P"],
      subjectStats: {
        dsa: { attended: 38, total: 40 },
        oop: { attended: 34, total: 36 },
        math: { attended: 36, total: 38 },
        os: { attended: 31, total: 34 },
        dbms: { attended: 32, total: 34 },
      },
      examScores: {
        dsaMid: 28,
        dsaLab: 24,
        oopMid: 27,
        oopQuiz: 19,
        mathMid: 29,
        mathQuiz: 19,
        osMid: 26,
        dbmsLab: 24,
      },
    }),
    USR_STU_103: buildStudentRecord({
      userId: "USR_STU_103",
      rollNo: "25ETCCS103",
      semester: "Sem 3",
      section: "A",
      cgpa: 7.9,
      sgpa: 8.1,
      paidAmount: 55000,
      pendingAmount: 30000,
      recentPattern: ["A", "P", "L", "A", "P", "P", "A", "P", "L", "P", "A", "P"],
      subjectStats: {
        dsa: { attended: 29, total: 40 },
        oop: { attended: 26, total: 36 },
        math: { attended: 28, total: 38 },
        os: { attended: 23, total: 34 },
        dbms: { attended: 25, total: 34 },
      },
      examScores: {
        dsaMid: 21,
        dsaLab: 20,
        oopMid: 20,
        oopQuiz: 15,
        mathMid: 22,
        mathQuiz: 14,
        osMid: 19,
        dbmsLab: 20,
      },
    }),
    USR_STU_104: buildStudentRecord({
      userId: "USR_STU_104",
      rollNo: "25ETCCS104",
      semester: "Sem 3",
      section: "A",
      cgpa: 8.6,
      sgpa: 8.7,
      paidAmount: 70000,
      pendingAmount: 15000,
      recentPattern: ["P", "L", "P", "P", "P", "A", "P", "L", "P", "P", "P", "P"],
      subjectStats: {
        dsa: { attended: 34, total: 40 },
        oop: { attended: 30, total: 36 },
        math: { attended: 33, total: 38 },
        os: { attended: 27, total: 34 },
        dbms: { attended: 28, total: 34 },
      },
      examScores: {
        dsaMid: 25,
        dsaLab: 22,
        oopMid: 24,
        oopQuiz: 17,
        mathMid: 26,
        mathQuiz: 16,
        osMid: 23,
        dbmsLab: 21,
      },
    }),
  },
};

export function getStudentRecord(campusStore, userId) {
  if (!campusStore?.studentsByUserId || !userId) return null;
  return campusStore.studentsByUserId[userId] || null;
}