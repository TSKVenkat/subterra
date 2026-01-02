import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AppState {
    // User
    userId: string | null;
    isLoggedIn: boolean;

    // Settings
    selectedState: string;
    language: string;
    offlineMode: boolean;
    pushNotifications: boolean;
    smsNotifications: boolean;

    // Actions
    setUserId: (id: string | null) => void;
    setSelectedState: (state: string) => void;
    setLanguage: (lang: string) => void;
    toggleOfflineMode: () => void;
    togglePushNotifications: () => void;
    toggleSmsNotifications: () => void;
    logout: () => void;
}

export const useAppStore = create<AppState>()(
    persist(
        (set) => ({
            // Initial state
            userId: null,
            isLoggedIn: false,
            selectedState: 'Punjab',
            language: 'en',
            offlineMode: true,
            pushNotifications: true,
            smsNotifications: false,

            // Actions
            setUserId: (id) => set({ userId: id, isLoggedIn: !!id }),
            setSelectedState: (state) => set({ selectedState: state }),
            setLanguage: (lang) => set({ language: lang }),
            toggleOfflineMode: () => set((s) => ({ offlineMode: !s.offlineMode })),
            togglePushNotifications: () => set((s) => ({ pushNotifications: !s.pushNotifications })),
            toggleSmsNotifications: () => set((s) => ({ smsNotifications: !s.smsNotifications })),
            logout: () => set({ userId: null, isLoggedIn: false }),
        }),
        {
            name: 'subterra-storage',
        }
    )
);
