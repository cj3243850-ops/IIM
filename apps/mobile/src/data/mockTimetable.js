// Master Timetable Schema with Universal Keys: YEAR_SEM_SECTION
export const mockTimetableData = {
  // Dropdown list for selection
  scheduleOptions: [
    { id: "FACULTY_PERSONAL", label: "My Schedule (Dr. Anirudh Sharma)", year: "Faculty", sem: "All" },
    // 1st Year
    { id: "YEAR1_SEM1_A", label: "1st Year - Sem 1 (Sec A)", year: 1, sem: 1, branch: "CSE" },
    { id: "YEAR1_SEM2_A", label: "1st Year - Sem 2 (Sec A)", year: 1, sem: 2, branch: "CSE" },
    // 2nd Year (Student Chetan Joshi's Current: Sem 3)
    { id: "YEAR2_SEM3_A", label: "2nd Year - Sem 3 (Sec A)", year: 2, sem: 3, branch: "CSE" },
    { id: "YEAR2_SEM4_A", label: "2nd Year - Sem 4 (Sec A)", year: 2, sem: 4, branch: "CSE" },
    // 3rd Year
    { id: "YEAR3_SEM5_A", label: "3rd Year - Sem 5 (Sec A)", year: 3, sem: 5, branch: "CSE" },
    { id: "YEAR3_SEM6_A", label: "3rd Year - Sem 6 (Sec A)", year: 3, sem: 6, branch: "CSE" },
    // 4th Year
    { id: "YEAR4_SEM7_A", label: "4th Year - Sem 7 (Sec A)", year: 4, sem: 7, branch: "CSE" },
    { id: "YEAR4_SEM8_A", label: "4th Year - Sem 8 (Sec A)", year: 4, sem: 8, branch: "CSE" },
  ],

  schedules: {
    // 1. Faculty Personal
    FACULTY_PERSONAL: {
      title: "Faculty Weekly Teaching Schedule",
      subtitle: "Dr. Anirudh Sharma • Associate Professor, CSE",
      days: {
        Mon: [
          { time: "09:30 - 10:20 AM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 01:10 PM", subject: "Data Structures Lab (Batch A1)", code: "CS307_LAB", room: "Lab 3", type: "LAB" },
        ],
        Tue: [
          { time: "10:30 - 11:20 AM", subject: "Adv. Engineering Mathematics", code: "3CS2-01", room: "LH-204", type: "THEORY" },
          { time: "02:00 - 02:50 PM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
        ],
        Wed: [
          { time: "09:30 - 10:20 AM", subject: "Adv. Engineering Mathematics", code: "3CS2-01", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 12:20 PM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
        ],
        Thu: [
          { time: "02:00 - 03:40 PM", subject: "Data Structures Lab (Batch A2)", code: "CS307_LAB", room: "Lab 3", type: "LAB" },
        ],
        Fri: [
          { time: "10:30 - 11:20 AM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
          { time: "03:00 - 04:30 PM", subject: "CSE Department Sync", code: "DEPT_MEET", room: "Seminar Hall", type: "EVENT" },
        ],
      },
    },

    // 2. Year 1 - Semester 1
    YEAR1_SEM1_A: {
      title: "Class Timetable: B.Tech 1st Year (Sem 1 - Sec A)",
      subtitle: "Engineering Physics & Basic Electronics • LH-101",
      days: {
        Mon: [
          { time: "09:30 - 10:20 AM", subject: "Engineering Mathematics I", code: "1FY2-01", room: "LH-101", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Engineering Physics", code: "1FY2-02", room: "LH-101", type: "THEORY" },
          { time: "11:30 - 01:10 PM", subject: "Physics Lab", code: "1FY2-20", room: "Physics Lab", type: "LAB" },
        ],
        Tue: [
          { time: "09:30 - 10:20 AM", subject: "Basic Electrical Engg.", code: "1FY3-08", room: "LH-101", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Communication Skills", code: "1FY1-04", room: "LH-101", type: "THEORY" },
        ],
        Wed: [
          { time: "09:30 - 10:20 AM", subject: "Engineering Physics", code: "1FY2-02", room: "LH-101", type: "THEORY" },
          { time: "02:00 - 03:40 PM", subject: "Engineering Workshop Practice", code: "1FY3-22", room: "Workshop", type: "LAB" },
        ],
        Thu: [
          { time: "10:30 - 11:20 AM", subject: "Engineering Mathematics I", code: "1FY2-01", room: "LH-101", type: "THEORY" },
          { time: "11:30 - 12:20 PM", subject: "Basic Electrical Engg.", code: "1FY3-08", room: "LH-101", type: "THEORY" },
        ],
        Fri: [
          { time: "09:30 - 10:20 AM", subject: "Communication Skills", code: "1FY1-04", room: "LH-101", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Engineering Mathematics I", code: "1FY2-01", room: "LH-101", type: "THEORY" },
        ],
      },
    },

    // 3. Year 1 - Semester 2
    YEAR1_SEM2_A: {
      title: "Class Timetable: B.Tech 1st Year (Sem 2 - Sec A)",
      subtitle: "Engineering Chemistry & Programming Fundamentals • LH-102",
      days: {
        Mon: [
          { time: "09:30 - 10:20 AM", subject: "Engineering Mathematics II", code: "2FY2-01", room: "LH-102", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Engineering Chemistry", code: "2FY2-03", room: "LH-102", type: "THEORY" },
        ],
        Tue: [
          { time: "11:30 - 01:10 PM", subject: "Computer Programming Lab (C)", code: "2FY3-24", room: "Lab 1", type: "LAB" },
        ],
        Wed: [
          { time: "09:30 - 10:20 AM", subject: "Programming for Problem Solving", code: "2FY3-06", room: "LH-102", type: "THEORY" },
        ],
        Thu: [
          { time: "10:30 - 11:20 AM", subject: "Basic Civil Engineering", code: "2FY3-09", room: "LH-102", type: "THEORY" },
        ],
        Fri: [
          { time: "09:30 - 10:20 AM", subject: "Engineering Mathematics II", code: "2FY2-01", room: "LH-102", type: "THEORY" },
        ],
      },
    },

    // 4. Year 2 - Semester 3 (Chetan Joshi's Live Semester)
    YEAR2_SEM3_A: {
      title: "Class Timetable: B.Tech 2nd Year (Sem 3 - Sec A)",
      subtitle: "Core Computer Science • Room LH-204",
      days: {
        Mon: [
          { time: "09:30 - 10:20 AM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Technical Communication", code: "CS305", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 01:10 PM", subject: "DSA Lab (Batch A1) / OOP Lab (Batch A2)", code: "CS307_LAB", room: "Lab 3 & 4", type: "LAB" },
          { time: "02:00 - 02:50 PM", subject: "Digital Electronics", code: "CS304", room: "LH-204", type: "THEORY" },
        ],
        Tue: [
          { time: "09:30 - 10:20 AM", subject: "Software Engineering", code: "CS303", room: "LH-204", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Adv. Engineering Mathematics", code: "3CS2-01", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 12:20 PM", subject: "Object Oriented Programming", code: "CS302", room: "LH-204", type: "THEORY" },
          { time: "02:00 - 02:50 PM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
        ],
        Wed: [
          { time: "09:30 - 10:20 AM", subject: "Adv. Engineering Mathematics", code: "3CS2-01", room: "LH-204", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Digital Electronics", code: "CS304", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 12:20 PM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
          { time: "02:00 - 03:40 PM", subject: "Digital Electronics Lab", code: "CS306_LAB", room: "Hardware Lab", type: "LAB" },
        ],
        Thu: [
          { time: "09:30 - 10:20 AM", subject: "Object Oriented Programming", code: "CS302", room: "LH-204", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Software Engineering", code: "CS303", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 12:20 PM", subject: "Technical Communication", code: "CS305", room: "LH-204", type: "THEORY" },
          { time: "02:00 - 03:40 PM", subject: "DSA Lab (Batch A2) / OOP Lab (Batch A1)", code: "CS307_LAB", room: "Lab 3 & 4", type: "LAB" },
        ],
        Fri: [
          { time: "09:30 - 10:20 AM", subject: "Software Engineering", code: "CS303", room: "LH-204", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Data Structures & Algorithms", code: "CS301", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 01:10 PM", subject: "R Programming Lab (Tra-R)", code: "TRA_R", room: "Innovation Lab", type: "LAB" },
        ],
      },
    },

    // 5. Year 2 - Semester 4
    YEAR2_SEM4_A: {
      title: "Class Timetable: B.Tech 2nd Year (Sem 4 - Sec A)",
      subtitle: "Database Systems & Microprocessors • LH-204",
      days: {
        Mon: [
          { time: "09:30 - 10:20 AM", subject: "Discrete Mathematics", code: "CS401", room: "LH-204", type: "THEORY" },
          { time: "11:30 - 01:10 PM", subject: "DBMS Lab", code: "CS406_LAB", room: "Lab 2", type: "LAB" },
        ],
        Tue: [
          { time: "10:30 - 11:20 AM", subject: "Database Management Systems", code: "CS402", room: "LH-204", type: "THEORY" },
        ],
        Wed: [
          { time: "09:30 - 10:20 AM", subject: "Theory of Computation", code: "CS403", room: "LH-204", type: "THEORY" },
        ],
        Thu: [
          { time: "02:00 - 03:40 PM", subject: "Linux Shell Scripting Lab", code: "CS407_LAB", room: "Lab 3", type: "LAB" },
        ],
        Fri: [
          { time: "10:30 - 11:20 AM", subject: "Microprocessors & Interfaces", code: "CS404", room: "LH-204", type: "THEORY" },
        ],
      },
    },

    // 6. Year 3 - Semester 5
    YEAR3_SEM5_A: {
      title: "Class Timetable: B.Tech 3rd Year (Sem 5 - Sec A)",
      subtitle: "System Programming & Web Technologies • LH-302",
      days: {
        Mon: [
          { time: "09:30 - 10:20 AM", subject: "Information Theory & Coding", code: "CS501", room: "LH-302", type: "THEORY" },
          { time: "10:30 - 11:20 AM", subject: "Compiler Design", code: "CS502", room: "LH-302", type: "THEORY" },
          { time: "02:00 - 03:40 PM", subject: "Web Development Lab", code: "CS506_LAB", room: "Lab 2", type: "LAB" },
        ],
        Tue: [
          { time: "10:30 - 11:20 AM", subject: "Operating Systems", code: "CS503", room: "LH-302", type: "THEORY" },
          { time: "11:30 - 12:20 PM", subject: "Computer Graphics", code: "CS504", room: "LH-302", type: "THEORY" },
        ],
        Wed: [
          { time: "09:30 - 10:20 AM", subject: "Compiler Design", code: "CS502", room: "LH-302", type: "THEORY" },
          { time: "02:00 - 03:40 PM", subject: "Compiler Lab", code: "CS507_LAB", room: "Lab 1", type: "LAB" },
        ],
        Thu: [
          { time: "10:30 - 11:20 AM", subject: "Operating Systems", code: "CS503", room: "LH-302", type: "THEORY" },
        ],
        Fri: [
          { time: "09:30 - 10:20 AM", subject: "Analysis of Algorithms", code: "CS505", room: "LH-302", type: "THEORY" },
        ],
      },
    },

    // 7. Year 3 - Semester 6
    YEAR3_SEM6_A: {
      title: "Class Timetable: B.Tech 3rd Year (Sem 6 - Sec A)",
      subtitle: "Computer Networks & AI Systems • LH-302",
      days: {
        Mon: [
          { time: "09:30 - 10:20 AM", subject: "Computer Networks", code: "CS601", room: "LH-302", type: "THEORY" },
          { time: "11:30 - 01:10 PM", subject: "Network Programming Lab", code: "CS606_LAB", room: "Lab 3", type: "LAB" },
        ],
        Tue: [
          { time: "10:30 - 11:20 AM", subject: "Artificial Intelligence", code: "CS602", room: "LH-302", type: "THEORY" },
        ],
        Wed: [
          { time: "09:30 - 10:20 AM", subject: "Cloud Computing", code: "CS603", room: "LH-302", type: "THEORY" },
        ],
        Thu: [
          { time: "02:00 - 03:40 PM", subject: "AI & ML Lab", code: "CS607_LAB", room: "AI Center", type: "LAB" },
        ],
        Fri: [
          { time: "10:30 - 11:20 AM", subject: "Information Security", code: "CS604", room: "LH-302", type: "THEORY" },
        ],
      },
    },

    // 8. Year 4 - Semester 7
    YEAR4_SEM7_A: {
      title: "Class Timetable: B.Tech 4th Year (Sem 7 - Sec A)",
      subtitle: "Big Data, IoT & Capstone Project 1 • Seminar Hall",
      days: {
        Mon: [
          { time: "10:30 - 11:20 AM", subject: "Internet of Things", code: "CS701", room: "LH-401", type: "THEORY" },
          { time: "02:00 - 04:30 PM", subject: "Major Project Stage 1 Review", code: "CS706_PROJ", room: "Project Lab", type: "EVENT" },
        ],
        Tue: [
          { time: "09:30 - 10:20 AM", subject: "Big Data Analytics", code: "CS702", room: "LH-401", type: "THEORY" },
        ],
        Wed: [
          { time: "11:30 - 01:10 PM", subject: "IoT & Embedded Lab", code: "CS707_LAB", room: "IoT Lab", type: "LAB" },
        ],
        Thu: [
          { time: "10:30 - 11:20 AM", subject: "Cyber Forensics", code: "CS703", room: "LH-401", type: "THEORY" },
        ],
        Fri: [
          { time: "09:30 - 11:20 AM", subject: "Industry Expert Lecture & T&P", code: "TNP_SESSION", room: "Auditorium", type: "EVENT" },
        ],
      },
    },

    // 9. Year 4 - Semester 8
    YEAR4_SEM8_A: {
      title: "Class Timetable: B.Tech 4th Year (Sem 8 - Sec A)",
      subtitle: "Full-Semester Industry Internship & Major Project • Techno NJR",
      days: {
        Mon: [
          { time: "09:30 - 11:30 AM", subject: "Industry Internship Assessment", code: "CS801_INTERN", room: "T&P Cell", type: "EVENT" },
        ],
        Tue: [
          { time: "10:00 - 01:00 PM", subject: "Final Dissertation / Capstone Stage 2", code: "CS802_DISSERT", room: "Innovation Lab", type: "LAB" },
        ],
        Wed: [
          { time: "09:30 - 11:30 AM", subject: "Patent & Research Paper Review", code: "CS803_IPR", room: "Conference Room", type: "EVENT" },
        ],
        Thu: [
          { time: "10:00 - 01:00 PM", subject: "Full-Stack Industry Project Sprint", code: "CS804_SPRINT", room: "Lab 4", type: "LAB" },
        ],
        Fri: [
          { time: "02:00 - 04:00 PM", subject: "Final Viva Voce & Technical Demo", code: "CS805_VIVA", room: "Seminar Hall", type: "EVENT" },
        ],
      },
    },
  },
};

// Helper: Access student's specific timetable by Year & Sem key
export const getStudentTimetable = (year = 2, sem = 3) => {
  const key = `YEAR${year}_SEM${sem}_A`;
  return mockTimetableData.schedules[key] || mockTimetableData.schedules.YEAR2_SEM3_A;
};