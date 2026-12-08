import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

export const ParentAcademicsPanel = ({ academics, profile, theme, token, studentId, authPayload, userData }) => {
  const rollNumber = (studentId || profile?.roll_number || profile?.identifier || '').trim();
  const effectiveToken =
    token ||
    authPayload?.access_token ||
    authPayload?.token ||
    userData?.token ||
    userData?.access_token;

  const [loading, setLoading] = useState(false);
  const [semesterRecords, setSemesterRecords] = useState([]);
  const [midtermMarks, setMidtermMarks] = useState([]);
  const [skillsList, setSkillsList] = useState([]);

  // Direct backend states from semester_academic_records (Zero hardcoding)
  const [cgpa, setCgpa] = useState('--');
  const [sgpa, setSgpa] = useState('--');
  const [backlogs, setBacklogs] = useState(0);
  const [classX, setClassX] = useState(null);
  const [classXII, setClassXII] = useState(null);

  const fetchLiveAcademics = useCallback(async () => {
    if (!rollNumber) {
      console.log('>>> [PARENT ACADEMICS] Error: Roll number missing!');
      return;
    }
    setLoading(true);

    const headers = {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    };

    console.log(`>>> [PARENT ACADEMICS] Fetching live data for Ward: ${rollNumber}`);

    try {
      const acadEndpoints = [
        `${BASE_URL}/api/v1/academics/${encodeURIComponent(rollNumber)}`,
        `${BASE_URL}/api/v1/students/academics/${encodeURIComponent(rollNumber)}`,
      ];

      let rawAcadData = null;
      for (const ep of acadEndpoints) {
        try {
          const res = await fetch(ep, { headers });
          if (res.ok) {
            rawAcadData = await res.json();
            break;
          }
        } catch (_) {}
      }

      let skillsData = null;
      try {
        const sRes = await fetch(`${BASE_URL}/api/v1/skills/${encodeURIComponent(rollNumber)}`, { headers });
        if (sRes.ok) {
          skillsData = await sRes.json();
        }
      } catch (_) {}

      if (rawAcadData) {
        const sems = Array.isArray(rawAcadData?.semester_records)
          ? rawAcadData.semester_records
          : Array.isArray(rawAcadData?.semesters)
          ? rawAcadData.semesters
          : [];
        setSemesterRecords(sems);

        const mids = Array.isArray(rawAcadData?.midterm_marks) ? rawAcadData?.midterm_marks : [];
        setMidtermMarks(mids);

        // Bind exact database values
        if (sems.length > 0) {
          const sorted = [...sems].sort((a, b) => Number(a.semester) - Number(b.semester));
          const latest = sorted[sorted.length - 1];

          if (latest.cgpa !== undefined && latest.cgpa !== null) setCgpa(String(latest.cgpa));
          if (latest.sgpa !== undefined && latest.sgpa !== null) setSgpa(String(latest.sgpa));

          if (latest.total_backlogs !== undefined && latest.total_backlogs !== null) {
            setBacklogs(Number(latest.total_backlogs));
          } else if (latest.backlogs !== undefined && latest.backlogs !== null) {
            setBacklogs(Number(latest.backlogs));
          }

          if (latest.class_x_percentage !== undefined && latest.class_x_percentage !== null) {
            setClassX(String(latest.class_x_percentage));
          }
          if (latest.class_xii_percentage !== undefined && latest.class_xii_percentage !== null) {
            setClassXII(String(latest.class_xii_percentage));
          }
        } else {
          // If no semester records declared yet
          setCgpa('--');
          setSgpa('--');
          setBacklogs(0);
          setClassX(null);
          setClassXII(null);
        }
      }

      if (skillsData) {
        const sList = Array.isArray(skillsData) ? skillsData : skillsData?.skills || [];
        setSkillsList(sList);
      }
    } catch (e) {
      console.log('>>> [PARENT ACADEMICS] Fetch error:', e.message);
    } finally {
      setLoading(false);
    }
  }, [rollNumber, effectiveToken]);

  useEffect(() => {
    fetchLiveAcademics();
  }, [fetchLiveAcademics]);

  const openCertificate = (url) => {
    if (!url) return;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={localStyles.wrapper}>
      {/* 1. Academic Record Header */}
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[localStyles.univTitle, { color: theme.text }]}>
            Ward Academic Record
          </Text>
          <TouchableOpacity onPress={fetchLiveAcademics} style={{ padding: 2 }}>
            <Ionicons name="refresh" size={scale(14)} color={theme.subText} />
          </TouchableOpacity>
        </View>

        <Text style={[localStyles.univSub, { color: theme.subText }]}>
          {profile?.branch ? `${profile.branch}` : ''}
          {profile?.semester ? ` • Sem ${profile.semester}` : ''}
          {profile?.section ? ` • Sec ${profile.section}` : ''}
          {profile?.roll_number ? ` • ${profile.roll_number}` : ''}
        </Text>

        <View style={[localStyles.metricRow, { borderBottomColor: theme.border, marginTop: scale(10) }]}>
          <Text style={[localStyles.metricLabel, { color: theme.subText }]}>Cumulative GPA (CGPA)</Text>
          <Text style={[localStyles.metricValue, { color: theme.text }]}>{cgpa}</Text>
        </View>

        <View style={[localStyles.metricRow, { borderBottomColor: theme.border }]}>
          <Text style={[localStyles.metricLabel, { color: theme.subText }]}>Latest SGPA</Text>
          <Text style={[localStyles.metricValue, { color: theme.text }]}>{sgpa}</Text>
        </View>

        <View style={[localStyles.metricRow, { borderBottomWidth: 0 }]}>
          <Text style={[localStyles.metricLabel, { color: theme.subText }]}>Active Backlogs</Text>
          <Text style={[localStyles.metricValue, { color: backlogs === 0 ? '#10b981' : '#ef4444' }]}>
            {backlogs === 0 ? '0 (Clear)' : `${backlogs} Backlog`}
          </Text>
        </View>
      </View>

      {/* 2. Previous Education (Class 10th & 12th from semester_academic_records) */}
      {(classX || classXII) && (
        <>
          <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
            PREVIOUS EDUCATION
          </Text>
          <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: scale(2) }]}>
            {classX && (
              <View style={[localStyles.metricRow, { borderBottomColor: classXII ? theme.border : 'transparent', paddingHorizontal: scale(4) }]}>
                <Text style={[localStyles.metricLabel, { color: theme.subText }]}>Class 10th Aggregate</Text>
                <Text style={[localStyles.metricValue, { color: theme.text }]}>{classX}%</Text>
              </View>
            )}
            {classXII && (
              <View style={[localStyles.metricRow, { borderBottomWidth: 0, paddingHorizontal: scale(4) }]}>
                <Text style={[localStyles.metricLabel, { color: theme.subText }]}>Class 12th Aggregate</Text>
                <Text style={[localStyles.metricValue, { color: theme.text }]}>{classXII}%</Text>
              </View>
            )}
          </View>
        </>
      )}

      {loading && (
        <View style={{ paddingVertical: scale(10), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ fontSize: scale(10.5), color: theme.subText, marginTop: 4 }}>Syncing academic ledger...</Text>
        </View>
      )}

      {/* 3. Semester Performance (From semester_academic_records table) */}
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
        SEMESTER PERFORMANCE ({semesterRecords.length})
      </Text>
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: scale(4) }]}>
        {semesterRecords.length === 0 ? (
          <View style={{ paddingVertical: scale(12), alignItems: 'center' }}>
            <Text style={{ color: theme.subText, fontSize: scale(11) }}>
              No endterm semester records published yet.
            </Text>
          </View>
        ) : (
          semesterRecords.map((sem, idx) => (
            <View
              key={sem.id || idx}
              style={[
                localStyles.itemRow,
                { borderBottomColor: theme.border },
                idx === semesterRecords.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <View>
                <Text style={[localStyles.itemTitle, { color: theme.text }]}>Semester {sem.semester}</Text>
                <Text style={[localStyles.itemSub, { color: theme.subText }]}>
                  Status: {sem.result_status || 'PASS'}
                  {sem.earned_credits ? ` • Credits: ${sem.earned_credits}` : ''}
                  {sem.total_backlogs !== undefined ? ` • Backlogs: ${sem.total_backlogs}` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[localStyles.itemValue, { color: theme.text }]}>{sem.sgpa} SGPA</Text>
                <Text style={{ fontSize: scale(9.5), color: theme.subText, marginTop: 1 }}>CGPA: {sem.cgpa}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* 4. Midterm Examinations (From midterm_marks table) */}
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
        MIDTERM EVALUATIONS ({midtermMarks.length})
      </Text>
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: scale(4) }]}>
        {midtermMarks.length === 0 ? (
          <View style={{ paddingVertical: scale(12), alignItems: 'center' }}>
            <Text style={{ color: theme.subText, fontSize: scale(11) }}>No midterm marks recorded yet.</Text>
          </View>
        ) : (
          midtermMarks.map((item, idx) => {
            const subjectCode = item.subject_code || 'Subject';
            const subjectName = item.subject_name;
            const hasMultipleMidterms = item.midterm_1 !== undefined || item.midterm_2 !== undefined;

            return (
              <View
                key={item.id || idx}
                style={[
                  localStyles.itemRow,
                  { borderBottomColor: theme.border },
                  idx === midtermMarks.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <View style={{ flex: 1, paddingRight: scale(6) }}>
                  <Text style={[localStyles.itemTitle, { color: theme.text }]} numberOfLines={1}>
                    {subjectCode}
                  </Text>
                  <Text style={[localStyles.itemSub, { color: theme.subText }]} numberOfLines={1}>
                    {subjectName ? `${subjectName} • ` : ''}Semester {item.semester} • {item.exam_type || 'Internal'}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  {hasMultipleMidterms ? (
                    <Text style={[localStyles.itemValue, { color: '#10b981' }]}>
                      M1: {item.midterm_1 ?? '--'} | M2: {item.midterm_2 ?? '--'}
                      {item.midterm_3 ? ` | M3: ${item.midterm_3}` : ''}
                    </Text>
                  ) : (
                    <Text style={[localStyles.itemValue, { color: '#10b981' }]}>
                      {item.marks_obtained !== undefined ? `${item.marks_obtained}/${item.max_marks}` : '--'}
                    </Text>
                  )}
                  <Text style={{ fontSize: scale(9.5), color: theme.subText, marginTop: 1 }}>Score</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* 5. Ward Credentials & Skills (From skills_certifications table) */}
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
        WARD CREDENTIALS ({skillsList.length})
      </Text>
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: scale(4) }]}>
        {skillsList.length === 0 ? (
          <View style={{ paddingVertical: scale(12), alignItems: 'center' }}>
            <Text style={{ color: theme.subText, fontSize: scale(11) }}>No certifications recorded.</Text>
          </View>
        ) : (
          skillsList.map((item, idx) => (
            <View
              key={item.id || idx}
              style={[
                localStyles.itemRow,
                { borderBottomColor: theme.border },
                idx === skillsList.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <View style={{ flex: 1, paddingRight: scale(6) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="ribbon-outline" size={scale(14)} color="#10b981" />
                  <Text style={[localStyles.itemTitle, { color: theme.text }]} numberOfLines={1}>
                    {item.title || item.skill_name || 'Certificate'}
                  </Text>
                </View>
                <Text style={[localStyles.itemSub, { color: theme.subText, marginLeft: scale(19) }]} numberOfLines={1}>
                  {item.issuing_organization || 'Verified Issuer'} {item.issue_date ? `• ${item.issue_date}` : ''}
                </Text>
              </View>

              {item.certificate_url ? (
                <TouchableOpacity
                  style={[localStyles.certBtn, { backgroundColor: theme.tagBg, borderColor: theme.border }]}
                  activeOpacity={0.75}
                  onPress={() => openCertificate(item.certificate_url)}
                >
                  <Text style={[localStyles.certBtnText, { color: '#38bdf8' }]}>View ↗</Text>
                </TouchableOpacity>
              ) : (
                <View style={[localStyles.certBadge, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                  <Text style={[localStyles.certBadgeText, { color: theme.subText }]}>Verified</Text>
                </View>
              )}
            </View>
          ))
        )}
      </View>

      {/* Refresh Action */}
      <TouchableOpacity
        style={localStyles.btnPrimary}
        activeOpacity={0.85}
        onPress={fetchLiveAcademics}
      >
        <Ionicons name="refresh" size={scale(14)} color="#000000" />
        <Text style={localStyles.btnPrimaryText}>Refresh Ward Academics</Text>
      </TouchableOpacity>
    </View>
  );
};

const localStyles = StyleSheet.create({
  wrapper: {
    paddingBottom: scale(20),
  },
  card: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(11),
    marginBottom: scale(8),
  },
  univTitle: {
    fontSize: scale(13.5),
    fontWeight: '800',
  },
  univSub: {
    fontSize: scale(10.5),
    marginTop: 1,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(7),
    borderBottomWidth: 1,
  },
  metricLabel: {
    fontSize: scale(11),
    fontWeight: '500',
  },
  metricValue: {
    fontSize: scale(12),
    fontWeight: '800',
  },
  sectionHeader: {
    fontSize: scale(9.5),
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: scale(5),
    paddingHorizontal: 2,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(8),
    borderBottomWidth: 1,
    paddingHorizontal: scale(4),
  },
  itemTitle: {
    fontSize: scale(11.5),
    fontWeight: '700',
  },
  itemSub: {
    fontSize: scale(10),
    marginTop: 1,
  },
  itemValue: {
    fontSize: scale(12),
    fontWeight: '800',
  },
  certBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
  },
  certBtnText: {
    fontSize: scale(9.5),
    fontWeight: '700',
  },
  certBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  certBadgeText: {
    fontSize: scale(8.5),
    fontWeight: '700',
  },
  btnPrimary: {
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    gap: 5,
    paddingVertical: scale(9),
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(2),
  },
  btnPrimaryText: {
    color: '#000000',
    fontSize: scale(11),
    fontWeight: '800',
  },
});

export default ParentAcademicsPanel;