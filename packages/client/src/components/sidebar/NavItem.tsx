import { motion } from 'framer-motion';
import { ReactNode } from 'react';

export interface NavItemProps {
  icon: ReactNode;
  label: string;
  isActive?: boolean;
  isCollapsed?: boolean;
  badge?: number | string;
  onClick?: () => void;
  disabled?: boolean;
}

export function NavItem({
  icon,
  label,
  isActive = false,
  isCollapsed = false,
  badge,
  onClick,
  disabled = false,
}: NavItemProps) {
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      className={`
        group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl
        transition-all duration-200 ease-out
        ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
        ${isActive
          ? 'bg-gradient-to-r from-[rgba(59,130,246,0.15)] to-[rgba(139,92,246,0.1)] text-white'
          : 'text-[#888888] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
        }
      `}
      whileHover={!disabled ? { x: 2 } : undefined}
      whileTap={!disabled ? { scale: 0.98 } : undefined}
    >
      {/* Active indicator bar */}
      {isActive && (
        <motion.div
          layoutId="nav-indicator"
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-gradient-to-b from-[#3b82f6] to-[#8b5cf6]"
          initial={{ opacity: 0, scaleY: 0 }}
          animate={{ opacity: 1, scaleY: 1 }}
          transition={{ duration: 0.2 }}
        />
      )}

      {/* Icon container */}
      <div className={`
        flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg
        transition-all duration-200
        ${isActive
          ? 'text-[#3b82f6]'
          : 'text-[#666666] group-hover:text-[#888888]'
        }
      `}>
        {icon}
      </div>

      {/* Label - animated visibility */}
      <motion.span
        initial={false}
        animate={{
          opacity: isCollapsed ? 0 : 1,
          width: isCollapsed ? 0 : 'auto',
        }}
        transition={{ duration: 0.2 }}
        className={`
          flex-1 text-left text-sm font-medium tracking-tight whitespace-nowrap overflow-hidden
          ${isCollapsed ? 'pointer-events-none' : ''}
        `}
      >
        {label}
      </motion.span>

      {/* Badge */}
      {badge !== undefined && !isCollapsed && (
        <motion.span
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`
            flex-shrink-0 min-w-5 h-5 px-1.5 flex items-center justify-center
            text-xs font-semibold rounded-full
            ${typeof badge === 'number' && badge > 0
              ? 'bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] text-white'
              : 'bg-[rgba(255,255,255,0.1)] text-[#666666]'
            }
          `}
        >
          {typeof badge === 'number' && badge > 99 ? '99+' : badge}
        </motion.span>
      )}

      {/* Collapsed badge dot */}
      {badge !== undefined && isCollapsed && typeof badge === 'number' && badge > 0 && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6]"
        />
      )}

      {/* Hover glow effect */}
      <div className={`
        absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none
        ${isActive ? 'bg-gradient-to-r from-[rgba(59,130,246,0.05)] to-transparent' : ''}
      `} />
    </motion.button>
  );
}
