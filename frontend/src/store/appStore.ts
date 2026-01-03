import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// State/District mapping from Flutter AppConstants
export const STATE_DISTRICT_MAP: Record<string, string> = {
    'Karnataka': 'Bangalore Urban',
    'Maharashtra': 'Pune',
    'Gujarat': 'Ahmedabad',
    'Tamil Nadu': 'Chennai',
    'Kerala': 'Thiruvananthapuram',
    'West Bengal': 'Kolkata',
    'Andhra Pradesh': 'Visakhapatnam',
    'Uttar Pradesh': 'Lucknow',
    'Rajasthan': 'Jaipur',
    'Madhya Pradesh': 'Indore',
    'Telangana': 'Hyderabad',
    'Delhi': 'New Delhi',
    'Punjab': 'Jalandhar',
    'Haryana': 'Karnal',
    'Bihar': 'Patna',
    'Odisha': 'Cuttack',
    'Jharkhand': 'Ranchi',
    'Uttarakhand': 'Dehradun',
};

// Language options
export const LANGUAGE_NAMES: Record<string, string> = {
    'en': 'English',
    'hi': 'हिंदी',
    'kn': 'ಕನ್ನಡ',
    'mr': 'मराठी',
    'ta': 'தமிழ்',
    'te': 'తెలుగు',
    'gu': 'ગુજરાતી',
    'bn': 'বাংলা',
};

// Water source types
export type WaterSource = 'groundwater' | 'reservoir' | 'river';

// User roles - Updated to match Flutter
export type UserRole = 'CITIZEN' | 'RESEARCHER' | 'POLICYMAKER';

interface AppState {
    // Selection state
    selectedState: string;
    selectedDistrict: string;
    selectedSource: WaterSource;
    selectedLanguage: string;

    // User state
    userId: string | null;
    userRole: UserRole;

    // UI state
    darkMode: boolean;
    offlineMode: boolean;

    // Notification state
    pushNotifications: boolean;
    smsNotifications: boolean;

    // Sync state
    lastSyncTime: Date | null;

    // Actions
    setSelectedState: (state: string) => void;
    setSelectedSource: (source: WaterSource) => void;
    setSelectedLanguage: (lang: string) => void;
    setUserId: (id: string | null) => void;
    setUserRole: (role: UserRole) => void;
    toggleDarkMode: () => void;
    toggleOfflineMode: () => void;
    togglePushNotifications: () => void;
    toggleSmsNotifications: () => void;
    syncData: () => void;
}

export const useAppStore = create<AppState>()(
    persist(
        (set) => ({
            // Initial state
            selectedState: 'Maharashtra',
            selectedDistrict: 'Pune',
            selectedSource: 'groundwater',
            selectedLanguage: 'en',
            userId: null,
            userRole: 'CITIZEN',
            darkMode: false,
            offlineMode: false,
            pushNotifications: true,
            smsNotifications: false,
            lastSyncTime: null,

            // Actions
            setSelectedState: (state) => set({
                selectedState: state,
                selectedDistrict: STATE_DISTRICT_MAP[state] || ''
            }),
            setSelectedSource: (source) => set({ selectedSource: source }),
            setSelectedLanguage: (lang) => set({ selectedLanguage: lang }),
            setUserId: (id) => set({ userId: id }),
            setUserRole: (role) => set({ userRole: role }),
            toggleDarkMode: () => set((state) => {
                const newMode = !state.darkMode;
                // Apply dark class to document
                document.documentElement.classList.toggle('dark', newMode);
                return { darkMode: newMode };
            }),
            toggleOfflineMode: () => set((state) => ({ offlineMode: !state.offlineMode })),
            togglePushNotifications: () => set((state) => ({ pushNotifications: !state.pushNotifications })),
            toggleSmsNotifications: () => set((state) => ({ smsNotifications: !state.smsNotifications })),
            syncData: () => set({ lastSyncTime: new Date() }),
        }),
        {
            name: 'subterra-storage',
            partialize: (state) => ({
                selectedState: state.selectedState,
                selectedLanguage: state.selectedLanguage,
                userRole: state.userRole,
                darkMode: state.darkMode,
                offlineMode: state.offlineMode,
                pushNotifications: state.pushNotifications,
                smsNotifications: state.smsNotifications,
                lastSyncTime: state.lastSyncTime,
            }),
        }
    )
);

// Helper functions for role-based features
export const RoleFeatures = {
    showExportFeatures: (role: UserRole) => role === 'RESEARCHER' || role === 'POLICYMAKER',
    showPolicyFeatures: (role: UserRole) => role === 'POLICYMAKER',
    showResearchFeatures: (role: UserRole) => role === 'RESEARCHER' || role === 'POLICYMAKER',
};
