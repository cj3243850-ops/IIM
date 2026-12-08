import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Platform,
  Dimensions,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const { width } = Dimensions.get('window');
const scale = (size) => (width < 380 ? Math.round(size * 0.9) : size);

const API = `${BASE_URL}/api/v1`;

const normalize = (value) => String(value ?? '').trim().toUpperCase();

const getList = (json, keys = []) => {
  if (Array.isArray(json)) return json;
  for (const key of keys) {
    if (Array.isArray(json?.[key])) return json[key];
  }
  return [];
};

export const FacultyDiscoverPanel = ({ theme, token, facultyId, user }) => {
  const colors = theme || {
    cardBg: '#09090b',
    border: '#27272a',
    text: '#ffffff',
    subText: '#a1a1aa',
    tagBg: '#18181b',
  };

  const resolvedFacultyId = facultyId || user?.faculty_id || user?.id || null;
  const resolvedUserId = user?.user_id || user?.id || facultyId || null;

  const [allocations, setAllocations] = useState([]);
  const [selectedAllocation, setSelectedAllocation] = useState(null);
  const [students, setStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [loadingAllocations, setLoadingAllocations] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const [allocationError, setAllocationError] = useState('');
  const [studentError, setStudentError] = useState('');

  // Selected Student Detailed Data
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loadingStudentDetails, setLoadingStudentDetails] = useState(false);
  const [studentDetails, setStudentDetails] = useState(null);

  const getHeaders = () => ({
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  // 1. Fetch Allocations
  const fetchAllocations = useCallback(async () => {
    setLoadingAllocations(true);
    setAllocationError('');
    setAllocations([]);
    setSelectedAllocation(null);
    setStudents([]);

    if (!token) {
      setAllocationError('Authentication token missing.');
      setLoadingAllocations(false);
      return;
    }

    if (!resolvedFacultyId) {
      setAllocationError('Faculty identity not resolved.');
      setLoadingAllocations(false);
      return;
    }

    const urls = [
      `${API}/faculty/allocations/${encodeURIComponent(resolvedFacultyId)}`,
      `${API}/allocations/${encodeURIComponent(resolvedFacultyId)}`,
    ];

    let list = [];

    for (const url of urls) {
      try {
        const response = await fetch(url, { method: 'GET', headers: getHeaders() });
        if (response.ok) {
          const json = await response.json();
          list = getList(json, ['allocations', 'data', 'items']);
          if (list.length > 0) break;
        }
      } catch (_) {}
    }

    setAllocations(list);
    setSelectedAllocation(list[0] || null);

    if (list.length === 0) {
      setAllocationError('No teaching allocations assigned.');
    }

    setLoadingAllocations(false);
  }, [token, resolvedFacultyId]);

  useEffect(() => {
    fetchAllocations();
  }, [fetchAllocations]);

  // 2. Fetch Class Student Roster (With Smart Batch Auto-Fallback)
  const fetchStudents = useCallback(async () => {
    setStudents([]);
    setStudentError('');
    setSearchQuery('');

    if (!selectedAllocation || !token) {
      setLoadingStudents(false);
      return;
    }

    const { department_code, semester, section, batch, subject_code, course_type } =
      selectedAllocation;

    if (!department_code || !section) {
      setStudentError('Allocation missing department or section.');
      return;
    }

    setLoadingStudents(true);

    const dept = String(department_code).trim();
    const sem = String(semester || 3).trim();
    const sec = String(section).trim();
    const primaryBatch = String(batch || '').trim();
    const sub = String(subject_code || '').trim();
    const ctype = String(course_type || 'RTU_THEORY').trim();

    // Batch variations agar allocation mein mismatched batch store ho
    const batchCandidates = [primaryBatch, '2025-2029', '2026-2030', '2024-2028', 'ALL'].filter(Boolean);

    let liveStudents = [];

    for (const b of batchCandidates) {
      const url = `${API}/faculty/students?department_code=${encodeURIComponent(dept)}&semester=${encodeURIComponent(sem)}&batch=${encodeURIComponent(b)}&section=${encodeURIComponent(sec)}&subject_code=${encodeURIComponent(sub)}&course_type=${encodeURIComponent(ctype)}`;

      try {
        console.log(`[DISCOVER ROSTER DEBUG] Trying batch '${b}':`, url);
        const res = await fetch(url, { method: 'GET', headers: getHeaders() });
        console.log(`[DISCOVER ROSTER DEBUG] Status for batch '${b}':`, res.status);

        if (res.ok) {
          const json = await res.json();
          const list = getList(json, ['students', 'data', 'items']);
          if (Array.isArray(list) && list.length > 0) {
            console.log(`[DISCOVER ROSTER DEBUG] Found ${list.length} students with batch '${b}'!`);
            liveStudents = list;
            break;
          }
        }
      } catch (err) {
        console.log('[DISCOVER ROSTER DEBUG] Request failed for batch:', b, err?.message);
      }
    }

    setStudents(liveStudents);

    if (liveStudents.length === 0) {
      setStudentError(`No students found in [${dept} Sem-${sem} Sec-${sec}].`);
    }

    setLoadingStudents(false);
  }, [token, selectedAllocation]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // 3. Fetch Real Student Details
  const handleOpenStudentDetails = async (st) => {
    setSelectedStudent(st);
    setLoadingStudentDetails(true);
    setStudentDetails(null);

    const studentRoll = String(st.roll_number || st.roll_no || '').trim().toUpperCase();
    const headers = getHeaders();

    console.log(`[DISCOVER DEBUG] >>> Opening details for Roll: ${studentRoll}`);

    try {
      // Step A: Academics (Semester Records, Midterms, Endterms)
      let academicData = null;
      const academicUrls = [
        `${API}/students/academics/${encodeURIComponent(studentRoll)}`,
        `${API}/academics/${encodeURIComponent(studentRoll)}`,
      ];

      for (const aUrl of academicUrls) {
        try {
          const aRes = await fetch(aUrl, { headers });
          if (aRes.ok) {
            academicData = await aRes.json();
            break;
          }
        } catch (_) {}
      }

      // Step B: Real Fee Details
      let feeData = null;
      const feeUrls = [
        `${API}/fees/student/${encodeURIComponent(studentRoll)}`,
        `${API}/students/fees/${encodeURIComponent(studentRoll)}`,
        `${API}/fees/dues/${encodeURIComponent(studentRoll)}`,
      ];

      for (const fUrl of feeUrls) {
        try {
          const fRes = await fetch(fUrl, { headers });
          if (fRes.ok) {
            feeData = await fRes.json();
            break;
          }
        } catch (_) {}
      }

      // Step C: Attendance Extraction (Using user_id Route)
      let totalPresent = 0;
      let totalAbsent = 0;

      const sessionUserEndpoints = [
        `${API}/faculty/attendance/session/${encodeURIComponent(resolvedUserId)}`,
        `${API}/attendance/session/${encodeURIComponent(resolvedUserId)}`,
        ...(resolvedFacultyId !== resolvedUserId
          ? [`${API}/faculty/attendance/session/${encodeURIComponent(resolvedFacultyId)}`]
          : []),
      ];

      let recordsExtracted = [];

      for (const sUrl of sessionUserEndpoints) {
        try {
          console.log('[DISCOVER ATTENDANCE DEBUG] Calling session route:', sUrl);
          const sRes = await fetch(sUrl, { headers });
          if (sRes.ok) {
            const sJson = await sRes.json();
            const recs = sJson?.records || sJson?.attendance || [];
            if (Array.isArray(recs) && recs.length > 0) {
              recordsExtracted = recs;
              break;
            }
          }
        } catch (_) {}
      }

      if (recordsExtracted.length > 0) {
        recordsExtracted.forEach((r) => {
          const rRoll = String(r.roll_number || r.roll_no || '').trim().toUpperCase();
          if (rRoll === studentRoll) {
            const status = String(r.status || '').toUpperCase();
            if (status === 'PRESENT') {
              totalPresent++;
            } else {
              totalAbsent++;
            }
          }
        });
      }

      const totalSessions = totalPresent + totalAbsent;
      const attendancePercentage =
        totalSessions > 0 ? Math.round((totalPresent / totalSessions) * 100) : null;

      setStudentDetails({
        profile: st,
        academics: academicData || { semester_records: [], midterm_marks: [], endterm_marks: [] },
        fees: feeData,
        attendanceStats: {
          present: totalPresent,
          absent: totalAbsent,
          total: totalSessions,
          percentage: attendancePercentage,
        },
      });
    } catch (err) {
      console.log('[DISCOVER DEBUG] Error fetching student details:', err);
    } finally {
      setLoadingStudentDetails(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return students;

    return students.filter((student) => {
      const name = String(student.full_name || student.name || '').toLowerCase();
      const roll = String(student.roll_number || '').toLowerCase();
      return name.includes(query) || roll.includes(query);
    });
  }, [students, searchQuery]);

  return (
    <View style={styles.wrapper}>
      {/* Header */}
      <View style={styles.headingRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: colors.text }]}>Student Discover</Text>
          <Text style={[styles.subtitle, { color: colors.subText }]}>
            Assigned class student directory
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.refreshButton, { backgroundColor: colors.tagBg, borderColor: colors.border }]}
          onPress={fetchAllocations}
          disabled={loadingAllocations}
        >
          {loadingAllocations ? (
            <ActivityIndicator size="small" color={colors.text} />
          ) : (
            <Ionicons name="refresh-outline" size={scale(16)} color={colors.text} />
          )}
        </TouchableOpacity>
      </View>

      {/* Allocations Horizontal Selector */}
      <Text style={[styles.sectionLabel, { color: colors.subText }]}>
        YOUR ALLOCATIONS ({allocations.length})
      </Text>

      {loadingAllocations ? (
        <View style={styles.loader}>
          <ActivityIndicator size="small" color={colors.text} />
          <Text style={[styles.loaderText, { color: colors.subText }]}>Loading allocations...</Text>
        </View>
      ) : allocationError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
          <Ionicons name="alert-circle-outline" size={scale(18)} color="#ef4444" />
          <Text style={[styles.messageText, { color: colors.text }]}>{allocationError}</Text>
          <TouchableOpacity
            style={[styles.retryButton, { borderColor: colors.border, backgroundColor: colors.tagBg }]}
            onPress={fetchAllocations}
          >
            <Text style={[styles.retryText, { color: colors.text }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {allocations.map((item, index) => {
            const active = selectedAllocation === item;
            return (
              <TouchableOpacity
                key={`${item.subject_code}-${index}`}
                activeOpacity={0.8}
                onPress={() => setSelectedAllocation(item)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.text : colors.cardBg,
                    borderColor: active ? colors.text : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipTitle,
                    { color: active ? colors.cardBg : colors.text },
                  ]}
                >
                  {item.subject_code} · Sec {item.section}
                </Text>
                <Text
                  style={[
                    styles.chipSub,
                    { color: active ? colors.cardBg : colors.subText },
                  ]}
                >
                  {item.department_code} · Sem {item.semester} · {item.course_type}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Selected Scope Banner */}
      {selectedAllocation && (
        <View style={[styles.scopeCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
          <Text style={[styles.scopeTitle, { color: colors.text }]}>Selected Class</Text>
          <Text style={[styles.scopeValue, { color: colors.subText }]}>
            {selectedAllocation.department_code} · Sem {selectedAllocation.semester} · Sec {selectedAllocation.section} · Batch {selectedAllocation.batch}
          </Text>
        </View>
      )}

      {/* Roster Header */}
      <View style={styles.rosterHeader}>
        <Text style={[styles.sectionLabel, { color: colors.subText, flex: 1 }]}>
          STUDENT ROSTER ({filteredStudents.length})
        </Text>
        <TouchableOpacity onPress={fetchStudents} disabled={!selectedAllocation || loadingStudents}>
          <Ionicons name="reload-outline" size={scale(16)} color={colors.subText} />
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      {selectedAllocation && (
        <View style={[styles.searchBox, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={scale(15)} color={colors.subText} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search student by name or roll..."
            placeholderTextColor={colors.subText}
            style={[styles.searchInput, { color: colors.text }]}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={scale(15)} color={colors.subText} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Student Cards List */}
      {loadingStudents ? (
        <View style={styles.loader}>
          <ActivityIndicator size="small" color={colors.text} />
          <Text style={[styles.loaderText, { color: colors.subText }]}>Loading class roster...</Text>
        </View>
      ) : studentError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={scale(18)} color={colors.subText} />
          <Text style={[styles.messageText, { color: colors.text }]}>{studentError}</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {filteredStudents.map((student, index) => (
            <TouchableOpacity
              key={student.id || student.roll_number || index}
              activeOpacity={0.7}
              onPress={() => handleOpenStudentDetails(student)}
              style={[styles.studentCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}
            >
              <View style={[styles.avatar, { backgroundColor: colors.tagBg, borderColor: colors.border }]}>
                <Text style={[styles.avatarText, { color: colors.text }]}>
                  {String(student.full_name || student.name || 'S').trim().charAt(0).toUpperCase()}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[styles.studentName, { color: colors.text }]} numberOfLines={1}>
                  {student.full_name || student.name || 'Student'}
                </Text>
                <Text style={[styles.studentMeta, { color: colors.subText }]}>
                  {student.roll_number || 'Roll N/A'} · Sec {student.section || selectedAllocation?.section || 'A'}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontSize: scale(10), color: colors.subText, fontWeight: '700' }}>View</Text>
                <Ionicons name="chevron-forward" size={scale(13)} color={colors.subText} />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Student Details Sheet */}
      <Modal
        visible={Boolean(selectedStudent)}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedStudent(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {selectedStudent?.full_name || selectedStudent?.name || 'Student Records'}
                </Text>
                <Text style={[styles.modalSub, { color: colors.subText }]}>
                  Roll Number: {selectedStudent?.roll_number}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setSelectedStudent(null)}
                style={[styles.closeBtn, { backgroundColor: colors.tagBg, borderColor: colors.border }]}
              >
                <Ionicons name="close" size={scale(18)} color={colors.text} />
              </TouchableOpacity>
            </View>

            {loadingStudentDetails ? (
              <View style={styles.modalLoader}>
                <ActivityIndicator size="small" color={colors.text} />
                <Text style={{ color: colors.subText, fontSize: scale(11), marginTop: 10 }}>
                  Fetching live academic, fee & attendance records...
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, gap: 12 }}>
                {/* 1. Student Enrollment */}
                <View style={[styles.detailSection, { backgroundColor: colors.tagBg, borderColor: colors.border }]}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="person-outline" size={14} color={colors.text} />
                    <Text style={[styles.sectionTitleText, { color: colors.text }]}>STUDENT ENROLLMENT</Text>
                  </View>
                  <View style={styles.gridRow}>
                    <View style={styles.gridCol}>
                      <Text style={[styles.fieldLabel, { color: colors.subText }]}>Department</Text>
                      <Text style={[styles.fieldVal, { color: colors.text }]}>
                        {selectedStudent?.department_code || selectedAllocation?.department_code || 'N/A'}
                      </Text>
                    </View>
                    <View style={styles.gridCol}>
                      <Text style={[styles.fieldLabel, { color: colors.subText }]}>Semester & Section</Text>
                      <Text style={[styles.fieldVal, { color: colors.text }]}>
                        Sem {selectedStudent?.semester || selectedAllocation?.semester || 3} ({selectedStudent?.section || selectedAllocation?.section || 'A'})
                      </Text>
                    </View>
                  </View>
                  <View style={styles.gridRow}>
                    <View style={styles.gridCol}>
                      <Text style={[styles.fieldLabel, { color: colors.subText }]}>Batch</Text>
                      <Text style={[styles.fieldVal, { color: colors.text }]}>
                        {selectedStudent?.batch || selectedAllocation?.batch || '2025-2029'}
                      </Text>
                    </View>
                    <View style={styles.gridCol}>
                      <Text style={[styles.fieldLabel, { color: colors.subText }]}>Enrollment Status</Text>
                      <Text style={[styles.fieldVal, { color: colors.text }]}>ACTIVE</Text>
                    </View>
                  </View>
                </View>

                {/* 2. Fee Payment & Dues Status */}
                <View style={[styles.detailSection, { backgroundColor: colors.tagBg, borderColor: colors.border }]}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="card-outline" size={14} color={colors.text} />
                    <Text style={[styles.sectionTitleText, { color: colors.text }]}>FEE & ACCOUNTS STATUS</Text>
                  </View>

                  <View style={styles.gridRow}>
                    <View style={styles.gridCol}>
                      <Text style={[styles.fieldLabel, { color: colors.subText }]}>Payment Status</Text>
                      <Text style={[styles.fieldVal, { color: colors.text, fontWeight: '800' }]}>
                        {studentDetails?.fees?.status ||
                          (studentDetails?.fees?.pending_dues > 0 ? 'PENDING' : 'CLEARED')}
                      </Text>
                    </View>
                    <View style={styles.gridCol}>
                      <Text style={[styles.fieldLabel, { color: colors.subText }]}>Pending Dues</Text>
                      <Text style={[styles.fieldVal, { color: colors.text, fontWeight: '800' }]}>
                        ₹{studentDetails?.fees?.pending_dues ?? studentDetails?.fees?.due_amount ?? 0}
                      </Text>
                    </View>
                    <View style={styles.gridCol}>
                      <Text style={[styles.fieldLabel, { color: colors.subText }]}>Total Paid</Text>
                      <Text style={[styles.fieldVal, { color: colors.text }]}>
                        ₹{studentDetails?.fees?.total_paid ?? studentDetails?.fees?.paid_amount ?? 0}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 3. Class Attendance Record */}
                <View style={[styles.detailSection, { backgroundColor: colors.tagBg, borderColor: colors.border }]}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="calendar-outline" size={14} color={colors.text} />
                    <Text style={[styles.sectionTitleText, { color: colors.text }]}>CLASS ATTENDANCE RECORD</Text>
                  </View>

                  {studentDetails?.attendanceStats?.total > 0 ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginVertical: 6 }}>
                      <View style={{ alignItems: 'center' }}>
                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                          {studentDetails.attendanceStats.percentage}%
                        </Text>
                        <Text style={{ fontSize: 9.5, color: colors.subText, marginTop: 2 }}>Presence Rate</Text>
                      </View>
                      <View style={{ alignItems: 'center' }}>
                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                          {studentDetails.attendanceStats.present}
                        </Text>
                        <Text style={{ fontSize: 9.5, color: colors.subText, marginTop: 2 }}>Attended</Text>
                      </View>
                      <View style={{ alignItems: 'center' }}>
                        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                          {studentDetails.attendanceStats.absent}
                        </Text>
                        <Text style={{ fontSize: 9.5, color: colors.subText, marginTop: 2 }}>Absent</Text>
                      </View>
                    </View>
                  ) : (
                    <Text style={{ color: colors.subText, fontSize: 10.5, textAlign: 'center', marginVertical: 6 }}>
                      No attendance sessions recorded for this student yet.
                    </Text>
                  )}
                </View>

                {/* 4. Semester Performance */}
                <View style={[styles.detailSection, { backgroundColor: colors.tagBg, borderColor: colors.border }]}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="trophy-outline" size={14} color={colors.text} />
                    <Text style={[styles.sectionTitleText, { color: colors.text }]}>SEMESTER PERFORMANCE</Text>
                  </View>

                  {Array.isArray(studentDetails?.academics?.semester_records) &&
                  studentDetails.academics.semester_records.length > 0 ? (
                    <View style={{ gap: 8 }}>
                      {studentDetails.academics.semester_records.map((semRec, i) => (
                        <View
                          key={semRec.id || i}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingVertical: 4,
                            borderBottomWidth: i === studentDetails.academics.semester_records.length - 1 ? 0 : 1,
                            borderBottomColor: colors.border,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                            Semester {semRec.semester}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 12 }}>
                            <Text style={{ fontSize: 10.5, color: colors.subText }}>
                              SGPA: <Text style={{ color: colors.text, fontWeight: '800' }}>{semRec.sgpa || 'N/A'}</Text>
                            </Text>
                            <Text style={{ fontSize: 10.5, color: colors.subText }}>
                              CGPA: <Text style={{ color: colors.text, fontWeight: '800' }}>{semRec.cgpa || 'N/A'}</Text>
                            </Text>
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.text }}>
                              {semRec.result_status || (semRec.backlogs > 0 ? `${semRec.backlogs} BACKLOG` : 'PASS')}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={{ color: colors.subText, fontSize: 10.5, textAlign: 'center', marginVertical: 4 }}>
                      No semester results published yet.
                    </Text>
                  )}
                </View>

                {/* 5. Midterm Examination Marks */}
                <View style={[styles.detailSection, { backgroundColor: colors.tagBg, borderColor: colors.border }]}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="document-text-outline" size={14} color={colors.text} />
                    <Text style={[styles.sectionTitleText, { color: colors.text }]}>MIDTERM EXAMINATION MARKS</Text>
                  </View>

                  {Array.isArray(studentDetails?.academics?.midterm_marks) &&
                  studentDetails.academics.midterm_marks.length > 0 ? (
                    <View style={{ gap: 6 }}>
                      {studentDetails.academics.midterm_marks.map((mid, idx) => {
                        const m1 = mid.midterm_1 !== null && mid.midterm_1 !== undefined ? mid.midterm_1 : '-';
                        const m2 = mid.midterm_2 !== null && mid.midterm_2 !== undefined ? mid.midterm_2 : '-';
                        const m3 = mid.midterm_3 !== null && mid.midterm_3 !== undefined ? mid.midterm_3 : '-';

                        return (
                          <View
                            key={mid.id || idx}
                            style={{
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              paddingVertical: 5,
                              borderBottomWidth: 1,
                              borderBottomColor: colors.border,
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.text }}>
                                {mid.subject_code}
                              </Text>
                              <Text style={{ fontSize: 9.5, color: colors.subText, marginTop: 1 }}>
                                Sem {mid.semester}
                              </Text>
                            </View>

                            <View style={{ flexDirection: 'row', gap: 6 }}>
                              <View style={[styles.markBadge, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                                <Text style={[styles.markLabel, { color: colors.subText }]}>MT-1</Text>
                                <Text style={[styles.markVal, { color: colors.text }]}>{m1}</Text>
                              </View>
                              <View style={[styles.markBadge, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                                <Text style={[styles.markLabel, { color: colors.subText }]}>MT-2</Text>
                                <Text style={[styles.markVal, { color: colors.text }]}>{m2}</Text>
                              </View>
                              <View style={[styles.markBadge, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                                <Text style={[styles.markLabel, { color: colors.subText }]}>MT-3</Text>
                                <Text style={[styles.markVal, { color: colors.text }]}>{m3}</Text>
                              </View>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={{ color: colors.subText, fontSize: 10.5, textAlign: 'center', marginVertical: 4 }}>
                      No midterm exam marks available.
                    </Text>
                  )}
                </View>

                {/* 6. Endterm Examination Marks */}
                <View style={[styles.detailSection, { backgroundColor: colors.tagBg, borderColor: colors.border }]}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="ribbon-outline" size={14} color={colors.text} />
                    <Text style={[styles.sectionTitleText, { color: colors.text }]}>ENDTERM EXAMINATION MARKS</Text>
                  </View>

                  {Array.isArray(studentDetails?.academics?.endterm_marks) &&
                  studentDetails.academics.endterm_marks.length > 0 ? (
                    <View style={{ gap: 6 }}>
                      {studentDetails.academics.endterm_marks.map((endRec, idx) => (
                        <View
                          key={endRec.id || idx}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingVertical: 5,
                            borderBottomWidth: 1,
                            borderBottomColor: colors.border,
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.text }}>
                              {endRec.subject_code}
                            </Text>
                            <Text style={{ fontSize: 9.5, color: colors.subText, marginTop: 1 }}>
                              Credits: {endRec.credits} · Sem {endRec.semester}
                            </Text>
                          </View>

                          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                            <View style={[styles.markBadge, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                              <Text style={[styles.markLabel, { color: colors.subText }]}>SCORE</Text>
                              <Text style={[styles.markVal, { color: colors.text }]}>{endRec.end_term ?? '-'}</Text>
                            </View>
                            <View style={[styles.markBadge, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                              <Text style={[styles.markLabel, { color: colors.subText }]}>GRADE</Text>
                              <Text style={[styles.markVal, { color: colors.text, fontWeight: '800' }]}>{endRec.grade || '-'}</Text>
                            </View>
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: '800',
                                color: colors.text,
                                textDecorationLine: endRec.is_backlog ? 'underline' : 'none',
                              }}
                            >
                              {endRec.is_backlog ? 'BACKLOG' : 'CLEARED'}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={{ color: colors.subText, fontSize: 10.5, textAlign: 'center', marginVertical: 4 }}>
                      No endterm results published yet.
                    </Text>
                  )}
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { paddingBottom: 20 },
  headingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  heading: { fontSize: scale(15), fontWeight: '900' },
  subtitle: { fontSize: scale(10), marginTop: 2 },
  refreshButton: {
    width: scale(32),
    height: scale(32),
    borderWidth: 1,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    fontSize: scale(9.5),
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 7,
  },
  chips: { flexDirection: 'row', gap: 7, paddingBottom: 10 },
  chip: {
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 145,
  },
  chipTitle: { fontSize: scale(10.5), fontWeight: '800' },
  chipSub: { fontSize: scale(8.5), marginTop: 3 },
  scopeCard: {
    borderWidth: 1,
    borderRadius: 7,
    padding: 10,
    marginBottom: 13,
  },
  scopeTitle: { fontSize: scale(10.5), fontWeight: '800', marginBottom: 3 },
  scopeValue: { fontSize: scale(9.5), marginTop: 2 },
  rosterHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  searchBox: {
    height: scale(37),
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: scale(10.5),
    paddingVertical: 0,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  loader: { paddingVertical: 22, alignItems: 'center', gap: 7 },
  loaderText: { fontSize: scale(10) },
  messageCard: {
    borderWidth: 1,
    borderRadius: 7,
    padding: 12,
    alignItems: 'center',
    gap: 7,
  },
  messageText: { fontSize: scale(10.5), textAlign: 'center' },
  retryButton: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 3,
  },
  retryText: { fontSize: scale(10), fontWeight: '800' },
  studentCard: {
    minHeight: 52,
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 12, fontWeight: '800' },
  studentName: { fontSize: scale(11), fontWeight: '800' },
  studentMeta: { fontSize: scale(9.5), marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    maxHeight: '82%',
    minHeight: '48%',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: scale(14), fontWeight: '900' },
  modalSub: { fontSize: scale(10.5), marginTop: 2 },
  closeBtn: {
    padding: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  modalLoader: { paddingVertical: 40, alignItems: 'center' },
  detailSection: {
    borderRadius: 7,
    borderWidth: 1,
    padding: 12,
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  sectionTitleText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  gridRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  gridCol: { flex: 1 },
  fieldLabel: { fontSize: 9.5 },
  fieldVal: { fontSize: 11, fontWeight: '700', marginTop: 1 },
  markBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    minWidth: 40,
  },
  markLabel: {
    fontSize: 7.5,
    fontWeight: '800',
  },
  markVal: {
    fontSize: 10,
    fontWeight: '800',
    marginTop: 1,
  },
});

export default FacultyDiscoverPanel;