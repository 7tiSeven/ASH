import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUserStore } from '@/stores/userStore';

interface UserMenuProps {
  isCollapsed?: boolean;
}

export function UserMenu({ isCollapsed = false }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { user, preferences, updatePreferences, clearUser } = useUserStore();

  // Close menu on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayName = user?.name || 'Guest User';
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleThemeToggle = () => {
    const nextTheme = preferences.theme === 'dark' ? 'light' : 'dark';
    updatePreferences({ theme: nextTheme });
  };

  const handleLogout = () => {
    clearUser();
    setIsOpen(false);
  };

  return (
    <div ref={menuRef} className="relative">
      {/* User button */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        className={`
          w-full flex items-center gap-3 p-2 rounded-xl
          transition-all duration-200
          hover:bg-[rgba(255,255,255,0.04)]
          ${isOpen ? 'bg-[rgba(255,255,255,0.06)]' : ''}
        `}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
      >
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          {user?.avatar ? (
            <img
              src={user.avatar}
              alt={displayName}
              className="w-9 h-9 rounded-xl object-cover ring-2 ring-[rgba(255,255,255,0.1)]"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center ring-2 ring-[rgba(255,255,255,0.1)]">
              <span className="text-xs font-semibold text-white">{initials}</span>
            </div>
          )}
          {/* Online indicator */}
          <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#22c55e] ring-2 ring-[#0a0a0a]" />
        </div>

        {/* User info */}
        <motion.div
          initial={false}
          animate={{
            opacity: isCollapsed ? 0 : 1,
            width: isCollapsed ? 0 : 'auto',
          }}
          transition={{ duration: 0.2 }}
          className={`flex-1 text-left overflow-hidden ${isCollapsed ? 'pointer-events-none' : ''}`}
        >
          <p className="text-sm font-medium text-white truncate">{displayName}</p>
          <p className="text-xs text-[#666666] truncate">{user?.email || 'Not signed in'}</p>
        </motion.div>

        {/* Chevron */}
        {!isCollapsed && (
          <motion.div
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            className="flex-shrink-0 text-[#666666]"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
            </svg>
          </motion.div>
        )}
      </motion.button>

      {/* Dropdown menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={`
              absolute bottom-full mb-2 ${isCollapsed ? 'left-0' : 'left-0 right-0'}
              min-w-[200px] p-1.5 rounded-xl
              bg-[rgba(17,17,17,0.95)] backdrop-blur-xl
              border border-[rgba(255,255,255,0.08)]
              shadow-xl shadow-black/50
              z-50
            `}
          >
            {/* User header in dropdown */}
            <div className="px-3 py-2.5 mb-1 border-b border-[rgba(255,255,255,0.06)]">
              <p className="text-sm font-medium text-white">{displayName}</p>
              <p className="text-xs text-[#666666]">{user?.email || 'Guest'}</p>
            </div>

            {/* Menu items */}
            <MenuButton
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
              label="Settings"
              onClick={() => setIsOpen(false)}
            />

            <MenuButton
              icon={
                preferences.theme === 'dark' ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
                  </svg>
                )
              }
              label={preferences.theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              onClick={handleThemeToggle}
              suffix={
                <div className={`w-8 h-4 rounded-full transition-colors ${preferences.theme === 'dark' ? 'bg-[#3b82f6]' : 'bg-[#2a2a2a]'}`}>
                  <motion.div
                    className="w-3 h-3 rounded-full bg-white mt-0.5"
                    animate={{ x: preferences.theme === 'dark' ? 18 : 2 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                </div>
              }
            />

            <div className="my-1.5 border-t border-[rgba(255,255,255,0.06)]" />

            <MenuButton
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                </svg>
              }
              label="Sign Out"
              onClick={handleLogout}
              variant="danger"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface MenuButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  suffix?: React.ReactNode;
  variant?: 'default' | 'danger';
}

function MenuButton({ icon, label, onClick, suffix, variant = 'default' }: MenuButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`
        w-full flex items-center gap-2.5 px-3 py-2 rounded-lg
        transition-all duration-150
        ${variant === 'danger'
          ? 'text-[#ef4444] hover:bg-[rgba(239,68,68,0.1)]'
          : 'text-[#999999] hover:text-white hover:bg-[rgba(255,255,255,0.06)]'
        }
      `}
    >
      <span className="flex-shrink-0">{icon}</span>
      <span className="flex-1 text-left text-sm">{label}</span>
      {suffix && <span className="flex-shrink-0">{suffix}</span>}
    </button>
  );
}
