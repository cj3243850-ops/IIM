import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_ENDPOINTS } from '../../config/apiConfig';
import { apiClient } from '../../services/apiClient';
import { useResponsiveLayout } from '../../utils/responsive';

export const ParentAcademicsPanel = ({ academics, profile, theme, token, studentId, authPayload, userData }) => {
  const { scale } = useResponsiveLayout();
  const localStyles = useMemo(() => createLocalStyles(scale), [scale]);
  const rollNumber = studentId || profile?.roll_number || '';
  const effectiveToken =
    token ||
    authPayload?.access_token ||
    authPayload?.token ||
    userData?.token ||
    userData?.access_token;

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [semesterRecords, setSemesterRecords] = useState(
    Array.isArray(academics?.semesters) ? academics.semesters : []
  );
  const [midtermMarks, setMidtermMarks] = useState(
    Array.isArray(academics?.midterms) ? academics.midterms : []
  );
  const [skillsList, setSkillsList] = useState(
    Array.isArray(academics?.skills) ? academics.skills : []
  );
  const [expandedSem, setExpandedSem] = useState(null);
  const [cgpa, setCgpa] = useState(academics?.cgpa ?? '-');
  const [sgpa, setSgpa] = useState(academics?.sgpa ?? '-');
  const [backlogs, setBacklogs] = useState(academics?.backlogs ?? 0);

  const reqIdRef = useRef(0);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const fetchLiveAcademics = useCallback(async () => {
    if (!rollNumber) return;
    const reqId = ++reqIdRef.current;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorText('');

    const headers = {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    };

    try {
      const acadRes = await apiClient.fetchRaw(API_ENDPOINTS.PARENT_WARD_ACADEMICS(rollNumber), {
        headers,
        signal: controller.signal,
      });
      if (!acadRes.ok) {
        const err = await acadRes.json().catch(() => null);
        throw new Error(err?.detail || 'Failed to load ward academics.');
      }

      const acadData = await acadRes.json();
      if (!mountedRef.current || reqId !== reqIdRef.current) return;

      const sems = Array.isArray(acadData?.semester_records) ? acadData.semester_records : [];
      const mids = Array.isArray(acadData?.midterm_marks) ? acadData.midterm_marks : [];
      const skills = Array.isArray(acadData?.skills) ? acadData.skills : [];

      setSemesterRecords(sems);
      setMidtermMarks(mids);
      setSkillsList(skills);
      setCgpa(acadData?.cgpa !== null && acadData?.cgpa !== undefined ? String(acadData.cgpa) : '-');
      setSgpa(acadData?.sgpa !== null && acadData?.sgpa !== undefined ? String(acadData.sgpa) : '-');
      setBacklogs(Number(acadData?.backlogs ?? 0));
    } catch (e) {
      if (e?.name === 'AbortError' || !mountedRef.current || reqId !== reqIdRef.current) return;
      console.log('Error fetching ward academics:', e);
      setErrorText(e.message || 'Unable to sync ward academics.');
    } finally {
      if (mountedRef.current && reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [rollNumber, effectiveToken]);

  useEffect(() => {
    fetchLiveAcademics();
  }, [fetchLiveAcademics]);

  return (
    <View style={localStyles.wrapper}>
      {/* 1. Academic Overview Card */}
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
          {profile?.branch || '-'} • Sem {profile?.semester || '-'} • Sec {profile?.section || '-'}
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
          <Text style={[localStyles.metricLabel, { color: theme.subText }]}>Total Backlogs</Text>
          <Text style={[localStyles.metricValue, { color: backlogs === 0 ? '#10b981' : '#ef4444' }]}>
            {backlogs === 0 ? '0 (Clear)' : `${backlogs} Backlog`}
          </Text>
        </View>
      </View>

      {errorText ? (
        <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: '#ef4444' }]}>
          <Text style={{ color: '#ef4444', fontSize: scale(11), fontWeight: '700' }}>{errorText}</Text>
        </View>
      ) : null}

      {loading && (
        <View style={{ paddingVertical: scale(10), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ fontSize: scale(10.5), color: theme.subText, marginTop: 4 }}>Syncing academic ledger...</Text>
        </View>
      )}

      {/* 2. Semester Ledger */}
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
        SEMESTER PERFORMANCE ({semesterRecords.length})
      </Text>
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: scale(4) }]}>
        {semesterRecords.length === 0 ? (
          <View style={{ paddingVertical: scale(12), alignItems: 'center' }}>
            <Text style={{ color: theme.subText, fontSize: scale(11) }}>No semester records published yet.</Text>
          </View>
        ) : (
          semesterRecords.map((sem, idx) => {
            const isExpanded = expandedSem === sem.semester;
            const subjects = Array.isArray(sem.subjects) ? sem.subjects : [];
            return (
              <View
                key={sem.id || idx}
                style={{ borderBottomColor: theme.border, borderBottomWidth: idx === semesterRecords.length - 1 ? 0 : 1 }}
              >
                <TouchableOpacity
                  style={localStyles.itemRow}
                  activeOpacity={0.75}
                  onPress={() => setExpandedSem(isExpanded ? null : sem.semester)}
                >
                  <View>
                    <Text style={[localStyles.itemTitle, { color: theme.text }]}>
                      Semester {sem.semester} {subjects.length > 0 ? `(${subjects.length} Subjects)` : ''}
                    </Text>
                    <Text style={[localStyles.itemSub, { color: theme.subText }]}>
                      {sem.result_status || 'PASS'} • Backlogs: {sem.total_backlogs ?? 0}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[localStyles.itemValue, { color: theme.text }]}>{sem.sgpa ?? '-'} SGPA</Text>
                      <Text style={{ fontSize: scale(9.5), color: theme.subText, marginTop: 1 }}>CGPA: {sem.cgpa ?? '-'}</Text>
                    </View>
                    {subjects.length > 0 && (
                      <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={scale(13)} color={theme.subText} />
                    )}
                  </View>
                </TouchableOpacity>

                {isExpanded && subjects.length > 0 && (
                  <View style={[localStyles.subList, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                    {subjects.map((sub, sIdx) => (
                      <View
                        key={sub.id || sIdx}
                        style={[
                          localStyles.subRow,
                          { borderBottomColor: theme.border, borderBottomWidth: sIdx === subjects.length - 1 ? 0 : 1 },
                        ]}
                      >
                        <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                          <Text style={{ color: theme.text, fontSize: scale(10.5), fontWeight: '700' }} numberOfLines={1}>
                            {sub.subject_name || sub.subject_code}
                          </Text>
                          <Text style={{ color: theme.subText, fontSize: scale(9) }}>
                            {sub.subject_code} • Credits: {sub.credits ?? 3}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ color: sub.is_backlog ? '#ef4444' : '#10b981', fontSize: scale(11), fontWeight: '800' }}>
                            {sub.grade || '-'}
                          </Text>
                          <Text style={{ color: theme.subText, fontSize: scale(9) }}>
                            Marks: {sub.end_term ?? '-'}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>

      {/* 3. Mid-Term Marks */}
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
        MID-TERM MARKS ({midtermMarks.length})
      </Text>
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: scale(4) }]}>
        {midtermMarks.length === 0 ? (
          <View style={{ paddingVertical: scale(12), alignItems: 'center' }}>
            <Text style={{ color: theme.subText, fontSize: scale(11) }}>No mid-term marks recorded yet.</Text>
          </View>
        ) : (
          midtermMarks.map((m, idx) => (
            <View
              key={m.id || `${m.subject_code}-${idx}`}
              style={[
                localStyles.itemRow,
                { borderBottomColor: theme.border, borderBottomWidth: idx === midtermMarks.length - 1 ? 0 : 1 },
              ]}
            >
              <View style={{ flex: 1, minWidth: 0, paddingRight: scale(8) }}>
                <Text style={[localStyles.itemTitle, { color: theme.text }]} numberOfLines={1}>
                  {m.subject_name || m.subject_code}
                </Text>
                <Text style={[localStyles.itemSub, { color: theme.subText }]}>
                  Sem {m.semester} • {m.subject_code} • MT1: {m.midterm_1 ?? '-'} | MT2: {m.midterm_2 ?? '-'} | MT3: {m.midterm_3 ?? '-'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[localStyles.itemValue, { color: '#10b981' }]}>
                  {m.best_avg !== null && m.best_avg !== undefined ? m.best_avg : '-'}
                </Text>
                <Text style={{ fontSize: scale(8.5), color: theme.subText }}>Best Avg</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* 4. Credentials & Certifications */}
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
        WARD CREDENTIALS ({skillsList.length})
      </Text>
      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border, paddingVertical: scale(4) }]}>
        {skillsList.length > 0 ? (
          skillsList.map((item, idx) => (
            <View
              key={item.id || idx}
              style={[
                localStyles.itemRow,
                { borderBottomColor: theme.border, borderBottomWidth: idx === skillsList.length - 1 ? 0 : 1 },
              ]}
            >
              <View style={{ flex: 1, minWidth: 0, paddingRight: scale(6) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="ribbon-outline" size={scale(14)} color="#10b981" />
                  <Text style={[localStyles.itemTitle, { color: theme.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                </View>
                <Text style={[localStyles.itemSub, { color: theme.subText, marginLeft: scale(19) }]} numberOfLines={1}>
                  {item.issuing_organization || 'Verified Issuer'} {item.issue_date ? `• ${item.issue_date}` : ''}
                </Text>
              </View>
              <View style={[localStyles.skillTag, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                <Text style={[localStyles.skillTagText, { color: theme.text }]}>
                  {item.category || 'Skill'}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <View style={{ paddingVertical: scale(12), alignItems: 'center' }}>
            <Text style={{ color: theme.subText, fontSize: scale(11) }}>No certifications recorded.</Text>
          </View>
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

const createLocalStyles = (scale) => StyleSheet.create({
  wrapper: { paddingBottom: scale(20) },
  card: { borderRadius: 8, borderWidth: 1.2, padding: scale(11), marginBottom: scale(8) },
  univTitle: { fontSize: scale(13.5), fontWeight: '800' },
  univSub: { fontSize: scale(10.5), marginTop: 1 },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(7),
    borderBottomWidth: 1,
  },
  metricLabel: { fontSize: scale(11), fontWeight: '500' },
  metricValue: { fontSize: scale(12), fontWeight: '800' },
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
    paddingHorizontal: scale(4),
  },
  itemTitle: { fontSize: scale(11.5), fontWeight: '700' },
  itemSub: { fontSize: scale(10), marginTop: 1 },
  itemValue: { fontSize: scale(12), fontWeight: '800' },
  subList: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: scale(8),
    marginBottom: scale(6),
    marginHorizontal: scale(4),
  },
  subRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(6),
  },
  skillTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  skillTagText: { fontSize: scale(8.5), fontWeight: '700' },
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
  btnPrimaryText: { color: '#000000', fontSize: scale(11), fontWeight: '800' },
});

export default ParentAcademicsPanel;
