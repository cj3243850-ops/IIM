import React, { useState, useEffect, useRef } from 'react';
import {
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Platform,
  ActivityIndicator,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';
import { getSavedAccounts, saveAccount, removeAccount } from '../../utils/authStorage';

export const LoginScreen = ({ onLoginSuccess }) => {
  const insets = useSafeAreaInsets();

  const [savedProfiles, setSavedProfiles] = useState([]);
  const [showManualForm, setShowManualForm] = useState(false);

  const [selectedRole, setSelectedRole] = useState('FACULTY');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');

  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  // Parent Multi-Ward Prompt State
  const [wardModalVisible, setWardModalVisible] = useState(false);
  const [parentAuthData, setParentAuthData] = useState(null);
  const [wardsList, setWardsList] = useState([]);
  const [loadingWards, setLoadingWards] = useState(false);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  const triggerAnimation = () => {
    fadeAnim.setValue(0);
    slideAnim.setValue(18);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const theme = {
    bg: '#000000',
    cardBg: '#0e0e11',
    inputBg: '#131317',
    text: '#ffffff',
    subText: '#94a3b8',
    border: '#27272a',
    activeBorder: '#ffffff',
    tagBg: '#18181b',
    danger: '#ef4444',
    dangerBg: 'rgba(239, 68, 68, 0.12)',
  };

  const roles = [
    { label: 'Faculty', key: 'FACULTY' },
    { label: 'Student', key: 'STUDENT' },
    { label: 'Parent', key: 'PARENT' },
  ];

  useEffect(() => {
    loadAccounts();
    triggerAnimation();
  }, []);

  const loadAccounts = async () => {
    const list = await getSavedAccounts();
    setSavedProfiles(list);
    if (list.length === 0) {
      setShowManualForm(true);
    }
  };

  const handleDeleteProfile = async (idToDelete) => {
    const updated = await removeAccount(idToDelete);
    setSavedProfiles(updated);
    if (updated.length === 0) {
      setShowManualForm(true);
      triggerAnimation();
    }
  };

  const handleQuickLogin = (profile) => {
    if (profile.rawRes && profile.role) {
      onLoginSuccess(profile.role, profile.rawRes);
    } else {
      setSelectedRole(profile.role || 'FACULTY');
      setIdentifier(profile.identifier || '');
      setEmail(profile.email || '');
      setShowManualForm(true);
      triggerAnimation();
    }
  };

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setErrorText('');
    setIdentifier('');
    setEmail('');
    setPassword('');
  };

  const fetchParentWards = async (token, rawRes) => {
    setLoadingWards(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      const res = await fetch(`${BASE_URL}/api/v1/parents/my-wards`, { headers });
      if (res.ok) {
        const data = await res.json();
        const list = data?.wards || (Array.isArray(data) ? data : []);
        if (list.length > 0) {
          setWardsList(list);
          setParentAuthData(rawRes);
          setWardModalVisible(true);
          return;
        }
      }
    } catch (err) {
      console.log('Error fetching wards after login:', err);
    } finally {
      setLoadingWards(false);
    }

    await saveAccount({
      role: 'PARENT',
      identifier: identifier.trim(),
      email: email.trim(),
      name: rawRes?.user?.name || rawRes?.user?.full_name || 'Parent User',
      rawRes,
    });
    onLoginSuccess('PARENT', rawRes);
  };

  const handleSelectWard = async (ward) => {
    setWardModalVisible(false);

    const targetRoll = String(ward.roll_number || ward.roll_no || '').trim();
    const targetStudentId = ward.id || ward.student_id;
    const targetStudentName = ward.full_name || ward.name || 'Student';
    const targetDept = ward.department_code || ward.branch || 'CSE';
    const targetSem = ward.current_sem || ward.semester || 1;
    const targetSec = ward.section || 'A';
    const targetBatch = ward.batch || '2025-2029';

    const normalizedWard = {
      ...ward,
      roll_number: targetRoll,
      name: targetStudentName,
      full_name: targetStudentName,
      branch: targetDept,
      department_code: targetDept,
      semester: targetSem,
      section: targetSec,
      batch: targetBatch,
    };

    const enrichedPayload = {
      ...parentAuthData,
      selected_ward: normalizedWard,
      ward: normalizedWard,
      active_ward: normalizedWard,
      identifier: targetRoll || identifier.trim(),
      roll_number: targetRoll,
      student_id: targetStudentId,
      department_code: targetDept,
      semester: targetSem,
      section: targetSec,
      user: {
        ...(parentAuthData?.user || {}),
        id: targetStudentId,
        student_id: targetStudentId,
        roll_number: targetRoll,
        full_name: targetStudentName,
        name: targetStudentName,
        ward_name: targetStudentName,
        department_code: targetDept,
        semester: targetSem,
        section: targetSec,
      },
    };

    console.log('[PARENT WARD SELECT] Selected:', targetStudentName, targetRoll);

    await saveAccount({
      role: 'PARENT',
      identifier: targetRoll ? `${identifier.trim()}_${targetRoll}` : identifier.trim(),
      email: email.trim(),
      name: `${parentAuthData?.user?.name || 'Parent'} (${targetStudentName})`,
      rawRes: enrichedPayload,
    });

    onLoginSuccess('PARENT', enrichedPayload);
  };

  const handleLoginSubmit = async () => {
    setErrorText('');
    const idVal = identifier.trim();
    const pwdVal = password.trim();
    const emailVal = email.trim();

    if (!idVal) {
      setErrorText('Identifier enter karein.');
      return;
    }

    if (!pwdVal) {
      setErrorText('Password enter karein.');
      return;
    }

    let finalEmail = emailVal;
    let finalIdentifier = idVal;

    if (selectedRole === 'PARENT') {
      if (!finalEmail) {
        finalEmail = idVal.includes('@') ? idVal : `${idVal.toLowerCase()}@campus.edu`;
      }
      if (finalIdentifier.includes('@')) {
        finalIdentifier = finalIdentifier.split('@')[0];
      }
    } else {
      if (!finalEmail) {
        setErrorText('Email enter karein.');
        return;
      }
    }

    setLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const payload = {
        role: selectedRole.toUpperCase(),
        identifier: finalIdentifier,
        email: finalEmail.toLowerCase(),
        password: pwdVal,
      };

      const response = await fetch(`${BASE_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const resData = await response.json().catch(() => null);

      if (!response.ok) {
        if (response.status === 401) {
          setErrorText(resData?.detail || 'Invalid login credentials.');
        } else if (response.status === 422) {
          const detailMsg = Array.isArray(resData?.detail)
            ? resData.detail.map((e) => e.msg).join(', ')
            : resData?.detail || 'Invalid input format.';
          setErrorText(detailMsg);
        } else {
          setErrorText(resData?.detail || `${selectedRole} login failed.`);
        }
        return;
      }

      const verifiedRole = resData?.role || resData?.user?.role || selectedRole;

      if (String(verifiedRole).toUpperCase() === 'PARENT') {
        const token = resData?.access_token || resData?.token || '';
        await fetchParentWards(token, resData);
      } else {
        const u = resData?.user || {};
        await saveAccount({
          role: verifiedRole,
          identifier: finalIdentifier,
          email: finalEmail,
          name: u.full_name || u.name || `${verifiedRole} User`,
          rawRes: resData,
        });
        onLoginSuccess(verifiedRole, resData);
      }
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        setErrorText('Connection timeout! Backend unreachable.');
      } else {
        setErrorText(`Backend unreachable (${BASE_URL})`);
      }
    } finally {
      setLoading(false);
    }
  };

  const topSafePadding = Math.max(insets.top, Platform.OS === 'android' ? 24 : 14);
  const bottomSafePadding = Math.max(insets.bottom, 16);

  return (
    <View style={[localStyles.container, { backgroundColor: theme.bg, paddingTop: topSafePadding }]}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" translucent />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[localStyles.topHeaderRow, { borderBottomColor: theme.border }]}>
          <View style={[localStyles.tagBadge, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
            <Text style={[localStyles.tagBadgeText, { color: theme.text }]}>Techno NJR </Text>
          </View>
          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.subText, letterSpacing: 0.5 }}>
            PORTAL LOGIN
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={[
            localStyles.scrollContent,
            { paddingBottom: bottomSafePadding + 24 }
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
              width: '100%',
            }}
          >
            {!showManualForm && savedProfiles.length > 0 ? (
              <View style={{ width: '100%' }}>
                <View style={{ alignItems: 'center', marginVertical: 20 }}>
                  <Text style={[localStyles.heading, { color: theme.text, marginBottom: 4 }]}>
                    Welcome Back
                  </Text>
                  <Text style={{ color: theme.subText, fontSize: 13, fontWeight: '500' }}>
                    Choose an account to continue
                  </Text>
                </View>

                <View style={{ gap: 10, marginBottom: 24 }}>
                  {savedProfiles.map((p, index) => (
                    <View
                      key={p.identifier || index}
                      style={[localStyles.instaCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
                    >
                      <TouchableOpacity
                        style={localStyles.instaCardBody}
                        activeOpacity={0.7}
                        onPress={() => handleQuickLogin(p)}
                      >
                        <View style={[localStyles.avatarCircle, { backgroundColor: theme.tagBg }]}>
                          <Ionicons
                            name={
                              p.role === 'STUDENT'
                                ? 'school'
                                : p.role === 'FACULTY'
                                ? 'briefcase'
                                : 'people'
                            }
                            size={20}
                            color="#ffffff"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[localStyles.instaName, { color: theme.text }]} numberOfLines={1}>
                            {p.name || p.identifier}
                          </Text>
                          <Text style={[localStyles.instaMeta, { color: theme.subText }]} numberOfLines={1}>
                            {p.role} • {p.identifier}
                          </Text>
                        </View>
                        <View style={localStyles.loginBadgeBtn}>
                          <Text style={localStyles.loginBadgeText}>Log In</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={localStyles.instaDeleteBtn}
                        activeOpacity={0.7}
                        onPress={() => handleDeleteProfile(p.identifier || p.email)}
                      >
                        <Ionicons name="trash-outline" size={18} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  style={[localStyles.secondaryActionBtn, { borderColor: theme.border }]}
                  activeOpacity={0.8}
                  onPress={() => {
                    setShowManualForm(true);
                    triggerAnimation();
                  }}
                >
                  <Ionicons name="person-add-outline" size={17} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '700' }}>
                    Log Into Another Account
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ width: '100%' }}>
                {savedProfiles.length > 0 && (
                  <TouchableOpacity
                    style={localStyles.backToSavedBtn}
                    onPress={() => {
                      setShowManualForm(false);
                      triggerAnimation();
                    }}
                  >
                    <Ionicons name="arrow-back" size={18} color={theme.text} />
                    <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>Saved Profiles</Text>
                  </TouchableOpacity>
                )}

                <Text style={[localStyles.heading, { color: theme.text }]}>Sign In</Text>

                <View style={[localStyles.roleSelectorRow, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                  {roles.map((r) => {
                    const isSelected = selectedRole === r.key;
                    return (
                      <TouchableOpacity
                        key={r.key}
                        style={[
                          localStyles.rolePill,
                          isSelected && { backgroundColor: '#ffffff', borderColor: '#ffffff' },
                        ]}
                        activeOpacity={0.8}
                        onPress={() => handleRoleSelect(r.key)}
                      >
                        <Text
                          style={[
                            localStyles.rolePillText,
                            {
                              color: isSelected ? '#000000' : theme.subText,
                              fontWeight: isSelected ? '800' : '600',
                            },
                          ]}
                        >
                          {r.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {errorText ? (
                  <View style={[localStyles.errorCard, { backgroundColor: theme.dangerBg, borderColor: theme.danger }]}>
                    <Ionicons name="alert-circle-outline" size={16} color={theme.danger} />
                    <Text style={{ color: theme.danger, fontSize: 12, fontWeight: '700', flex: 1 }}>
                      {errorText}
                    </Text>
                  </View>
                ) : null}

                <View style={localStyles.formGroup}>
                  <Text style={[localStyles.inputLabel, { color: theme.text }]}>
                    {selectedRole === 'STUDENT'
                      ? 'Roll Number'
                      : selectedRole === 'FACULTY'
                      ? 'Faculty ID'
                      : 'Parent Identifier'}
                  </Text>
                  <View
                    style={[
                      localStyles.inputWrapper,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: focusedField === 'identifier' ? theme.activeBorder : theme.border,
                      },
                    ]}
                  >
                    <TextInput
                      style={[localStyles.textInput, { color: theme.text }]}
                      placeholder={
                        selectedRole === 'STUDENT'
                          ? 'Enter Roll Number'
                          : selectedRole === 'FACULTY'
                          ? 'Enter Faculty ID'
                          : 'Enter Identifier'
                      }
                      placeholderTextColor={theme.subText}
                      value={identifier}
                      onChangeText={(t) => {
                        setIdentifier(t);
                        setErrorText('');
                      }}
                      onFocus={() => setFocusedField('identifier')}
                      onBlur={() => setFocusedField(null)}
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={localStyles.formGroup}>
                  <Text style={[localStyles.inputLabel, { color: theme.text }]}>Official Email</Text>
                  <View
                    style={[
                      localStyles.inputWrapper,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: focusedField === 'email' ? theme.activeBorder : theme.border,
                      },
                    ]}
                  >
                    <TextInput
                      style={[localStyles.textInput, { color: theme.text }]}
                      placeholder="name@campus.edu"
                      placeholderTextColor={theme.subText}
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        setErrorText('');
                      }}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={localStyles.formGroup}>
                  <Text style={[localStyles.inputLabel, { color: theme.text }]}>Password</Text>
                  <View
                    style={[
                      localStyles.inputWrapper,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: focusedField === 'password' ? theme.activeBorder : theme.border,
                      },
                    ]}
                  >
                    <TextInput
                      style={[localStyles.textInput, { color: theme.text, flex: 1 }]}
                      placeholder="Enter password"
                      placeholderTextColor={theme.subText}
                      value={password}
                      onChangeText={(t) => {
                        setPassword(t);
                        setErrorText('');
                      }}
                      secureTextEntry={!showPassword}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ paddingHorizontal: 6, paddingVertical: 4 }}>
                      <Text style={{ color: theme.subText, fontSize: 13, fontWeight: '700' }}>
                        {showPassword ? 'Hide' : 'Show'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  style={localStyles.forgotRow}
                  activeOpacity={0.7}
                  onPress={() => {
                    setResetEmail(email || identifier || '');
                    setResetSent(false);
                    setForgotModalVisible(true);
                  }}
                >
                  <Text style={[localStyles.forgotText, { color: theme.subText }]}>Forgot password?</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[localStyles.loginBtn, { backgroundColor: '#ffffff', borderColor: '#ffffff' }]}
                  activeOpacity={0.85}
                  disabled={loading || loadingWards}
                  onPress={handleLoginSubmit}
                >
                  {loading || loadingWards ? (
                    <ActivityIndicator size="small" color="#000000" />
                  ) : (
                    <Text style={[localStyles.loginBtnText, { color: '#000000' }]}>
                      Sign In as {selectedRole}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Ward Selection Modal */}
      <Modal visible={wardModalVisible} transparent={true} animationType="fade">
        <View style={modalStyles.overlay}>
          <View style={[modalStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <View style={[modalStyles.header, { borderBottomColor: theme.border }]}>
              <View>
                <Text style={[modalStyles.title, { color: theme.text }]}>Select Ward</Text>
                <Text style={{ color: theme.subText, fontSize: 12, marginTop: 2 }}>
                  Choose which student portal to access
                </Text>
              </View>
            </View>

            <View style={{ gap: 10, marginVertical: 12 }}>
              {wardsList.map((w, idx) => (
                <TouchableOpacity
                  key={w.roll_number || w.id || idx}
                  style={[localStyles.wardCard, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
                  activeOpacity={0.8}
                  onPress={() => handleSelectWard(w)}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[localStyles.wardName, { color: theme.text }]}>{w.full_name || w.name}</Text>
                    <Text style={[localStyles.wardMeta, { color: theme.subText }]}>
                      {w.department_code || w.branch || 'CSE'} • Sem {w.current_sem || w.semester || 1} • Sec {w.section || 'A'}
                    </Text>
                    <Text style={[localStyles.wardRoll, { color: theme.subText }]}>Roll: {w.roll_number}</Text>
                  </View>
                  <Ionicons name="arrow-forward-circle" size={24} color="#ffffff" />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Forgot Password Modal */}
      <Modal visible={forgotModalVisible} transparent={true} animationType="fade" onRequestClose={() => setForgotModalVisible(false)}>
        <View style={modalStyles.overlay}>
          <TouchableOpacity style={modalStyles.backdrop} activeOpacity={1} onPress={() => setForgotModalVisible(false)} />
          <View style={[modalStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <View style={[modalStyles.header, { borderBottomColor: theme.border }]}>
              <Text style={[modalStyles.title, { color: theme.text }]}>Reset Password</Text>
              <TouchableOpacity onPress={() => setForgotModalVisible(false)} style={{ padding: 4 }}>
                <Ionicons name="close" size={18} color={theme.text} />
              </TouchableOpacity>
            </View>

            {resetSent ? (
              <View style={{ paddingVertical: 18, alignItems: 'center' }}>
                <Ionicons name="mail-unread-outline" size={32} color="#ffffff" />
                <Text style={{ color: theme.text, fontSize: 13, fontWeight: '700', marginTop: 8 }}>
                  Reset link dispatched!
                </Text>
              </View>
            ) : (
              <>
                <Text style={{ color: theme.subText, fontSize: 12, marginBottom: 8 }}>
                  Enter your registered institutional email:
                </Text>
                <TextInput
                  style={[modalStyles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
                  placeholder="name@campus.edu"
                  placeholderTextColor={theme.subText}
                  value={resetEmail}
                  onChangeText={setResetEmail}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={[modalStyles.actionBtn, { backgroundColor: '#ffffff' }]}
                  activeOpacity={0.8}
                  onPress={() => {
                    if (resetEmail.trim()) setResetSent(true);
                  }}
                >
                  <Text style={[modalStyles.actionBtnText, { color: '#000000' }]}>Send Reset Link</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const localStyles = StyleSheet.create({
  container: { flex: 1 },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  tagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  tagBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginBottom: 12,
  },
  instaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.2,
    padding: 12,
  },
  instaCardBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instaName: { fontSize: 14, fontWeight: '800' },
  instaMeta: { fontSize: 11, marginTop: 2 },
  loginBadgeBtn: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginRight: 6,
  },
  loginBadgeText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '800',
  },
  instaDeleteBtn: { padding: 8 },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 10,
    borderWidth: 1.2,
  },
  backToSavedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  roleSelectorRow: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 14,
  },
  rolePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rolePillText: { fontSize: 13 },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
  },
  formGroup: { marginBottom: 12 },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: 12,
  },
  textInput: {
    fontSize: 14,
    fontWeight: '500',
    width: '100%',
    height: '100%',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  forgotRow: {
    alignSelf: 'flex-end',
    marginTop: 2,
    marginBottom: 14,
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  loginBtn: {
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  loginBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  wardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1.2,
  },
  wardName: { fontSize: 14, fontWeight: '800' },
  wardMeta: { fontSize: 12, marginTop: 2 },
  wardRoll: { fontSize: 11, marginTop: 2 },
});

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    zIndex: 100,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 10,
    borderWidth: 1.2,
    padding: 16,
    zIndex: 105,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    marginBottom: 10,
  },
  title: { fontSize: 15, fontWeight: '800' },
  input: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
    marginBottom: 12,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  actionBtn: {
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  actionBtnText: { fontSize: 13, fontWeight: '800' },
});

export default LoginScreen;