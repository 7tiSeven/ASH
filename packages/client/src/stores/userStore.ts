import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface UserPreferences {
  theme: 'dark' | 'light' | 'system';
  voiceEnabled: boolean;
  soundEnabled: boolean;
  reduceAnimations: boolean;
  fontSize: 'small' | 'medium' | 'large';
  language: string;
  autoSave: boolean;
  showTimestamps: boolean;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  createdAt: number;
}

interface UserState {
  // User data
  user: User | null;
  isAuthenticated: boolean;

  // Preferences
  preferences: UserPreferences;

  // Session
  sessionId: string | null;
  lastActive: number;

  // Actions
  setUser: (user: User | null) => void;
  updateUser: (updates: Partial<User>) => void;
  clearUser: () => void;

  updatePreferences: (updates: Partial<UserPreferences>) => void;
  resetPreferences: () => void;

  setSessionId: (sessionId: string | null) => void;
  updateLastActive: () => void;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  voiceEnabled: false,
  soundEnabled: true,
  reduceAnimations: false,
  fontSize: 'medium',
  language: 'en',
  autoSave: true,
  showTimestamps: true,
};

const generateSessionId = () => `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      isAuthenticated: false,
      preferences: DEFAULT_PREFERENCES,
      sessionId: null,
      lastActive: Date.now(),

      // User actions
      setUser: (user) => {
        set({
          user,
          isAuthenticated: !!user,
          sessionId: user ? generateSessionId() : null,
          lastActive: Date.now(),
        });
      },

      updateUser: (updates) => {
        const currentUser = get().user;
        if (currentUser) {
          set({
            user: { ...currentUser, ...updates },
            lastActive: Date.now(),
          });
        }
      },

      clearUser: () => {
        set({
          user: null,
          isAuthenticated: false,
          sessionId: null,
        });
      },

      // Preferences actions
      updatePreferences: (updates) => {
        set((state) => ({
          preferences: { ...state.preferences, ...updates },
        }));

        // Apply theme change
        const newTheme = updates.theme;
        if (newTheme) {
          applyTheme(newTheme);
        }

        // Apply reduce animations
        if (updates.reduceAnimations !== undefined) {
          document.documentElement.classList.toggle('reduce-motion', updates.reduceAnimations);
        }
      },

      resetPreferences: () => {
        set({ preferences: DEFAULT_PREFERENCES });
        applyTheme(DEFAULT_PREFERENCES.theme);
      },

      // Session actions
      setSessionId: (sessionId) => set({ sessionId }),

      updateLastActive: () => set({ lastActive: Date.now() }),
    }),
    {
      name: 'ash-user-store',
      partialize: (state) => ({
        user: state.user,
        preferences: state.preferences,
      }),
    }
  )
);

// Helper function to apply theme
function applyTheme(theme: 'dark' | 'light' | 'system') {
  const root = document.documentElement;

  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.toggle('dark', prefersDark);
    root.classList.toggle('light', !prefersDark);
  } else {
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('light', theme === 'light');
  }
}

// Initialize theme on load
if (typeof window !== 'undefined') {
  const stored = localStorage.getItem('ash-user-store');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed.state?.preferences?.theme) {
        applyTheme(parsed.state.preferences.theme);
      }
    } catch {
      // Use default
    }
  }
}
