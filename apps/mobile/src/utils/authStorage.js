import AsyncStorage from '@react-native-async-storage/async-storage';

const SAVED_ACCOUNTS_KEY = '@aravali_saved_accounts_v2';
const ACTIVE_SESSION_KEY = '@aravali_active_session_v2';

// Active Session (Auto Login ke liye)
export const getActiveSession = async () => {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

export const setActiveSession = async (sessionData) => {
  try {
    await AsyncStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(sessionData));
  } catch (e) {}
};

export const clearActiveSession = async () => {
  try {
    await AsyncStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch (e) {}
};

// Saved Accounts (Instagram Switcher list)
export const getSavedAccounts = async () => {
  try {
    const raw = await AsyncStorage.getItem(SAVED_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

export const saveAccount = async (accountData) => {
  try {
    const list = await getSavedAccounts();
    const idKey = (accountData.identifier || accountData.email || '').toLowerCase().trim();
    const filtered = list.filter(
      (item) => (item.identifier || item.email || '').toLowerCase().trim() !== idKey
    );
    const updated = [accountData, ...filtered];
    await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    return [];
  }
};

export const removeAccount = async (identifierOrEmail) => {
  try {
    const list = await getSavedAccounts();
    const idKey = (identifierOrEmail || '').toLowerCase().trim();
    const updated = list.filter(
      (item) => (item.identifier || item.email || '').toLowerCase().trim() !== idKey
    );
    await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    return [];
  }
};