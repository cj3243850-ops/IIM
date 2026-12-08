import React, { useState, useEffect } from 'react';
import { StyleSheet, StatusBar, View, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { FacultyDashboardScreen } from './src/screens/faculty/FacultyDashboardScreen';
import { StudentDashboardScreen } from './src/screens/student/StudentDashboardScreen';
import { ParentDashboardScreen } from './src/screens/parent/ParentDashboardScreen';
import { getActiveSession, setActiveSession, clearActiveSession } from './src/utils/authStorage';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('loading');
  const [userRole, setUserRole] = useState(null);
  const [authPayload, setAuthPayload] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(true);

  useEffect(() => {
    checkSavedSession();
  }, []);

  const checkSavedSession = async () => {
    const session = await getActiveSession();
    if (session && session.role && session.payload) {
      setUserRole(session.role);
      setAuthPayload(session.payload);
      setCurrentScreen('dashboard');
    } else {
      setCurrentScreen('login');
    }
  };

  const handleLoginSuccess = async (role, backendResponse) => {
    const rawRole =
      role ||
      backendResponse?.role ||
      backendResponse?.user?.role ||
      backendResponse?.user_type ||
      '';

    const normalized = String(rawRole).trim().toUpperCase();

    let finalRole = 'STUDENT';
    if (normalized.includes('FACULTY')) {
      finalRole = 'FACULTY';
    } else if (normalized.includes('PARENT')) {
      finalRole = 'PARENT';
    } else if (normalized.includes('STUDENT')) {
      finalRole = 'STUDENT';
    }

    const cleanToken = backendResponse?.access_token || backendResponse?.token || '';
    const cleanUser = backendResponse?.user || backendResponse;

    const payload = {
      ...backendResponse,
      access_token: cleanToken,
      token: cleanToken,
      user: cleanUser,
    };

    await setActiveSession({ role: finalRole, payload });

    setUserRole(finalRole);
    setAuthPayload(payload);
    setCurrentScreen('dashboard');
  };

  const handleLogout = async () => {
    await clearActiveSession();
    setAuthPayload(null);
    setUserRole(null);
    setCurrentScreen('login');
  };

  if (currentScreen === 'loading') {
    return (
      <View style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  const renderContent = () => {
    if (currentScreen === 'dashboard' && authPayload) {
      const activeToken = authPayload?.access_token || authPayload?.token;

      if (userRole === 'FACULTY') {
        return (
          <FacultyDashboardScreen
            isDarkMode={isDarkMode}
            setIsDarkMode={setIsDarkMode}
            onLogout={handleLogout}
            authPayload={authPayload}
            userData={authPayload.user}
            token={activeToken}
          />
        );
      }

      if (userRole === 'PARENT') {
        return (
          <ParentDashboardScreen
            isDarkMode={isDarkMode}
            setIsDarkMode={setIsDarkMode}
            onLogout={handleLogout}
            authPayload={authPayload}
            userData={authPayload.user}
            token={activeToken}
          />
        );
      }

      return (
        <StudentDashboardScreen
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          onLogout={handleLogout}
          authPayload={authPayload}
          userData={authPayload.user}
          token={activeToken}
        />
      );
    }

    return (
      <LoginScreen
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#000000" translucent={false} />
      <SafeAreaView style={styles.root} edges={['top']}>
        {renderContent()}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
});