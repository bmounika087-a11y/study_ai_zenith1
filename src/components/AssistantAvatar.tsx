import { motion } from 'framer-motion';

export type AssistantMood = 'idle' | 'listening' | 'thinking' | 'speaking';

interface AssistantAvatarProps {
  mood?: AssistantMood;
  size?: 'sm' | 'md' | 'lg';
}

export function AssistantAvatar({ mood = 'idle', size = 'md' }: AssistantAvatarProps) {
  const dims =
    size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-24 h-24' : 'w-14 h-14';
  const ringDims =
    size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-28 h-28' : 'w-16 h-16';

  const isActive = mood === 'listening' || mood === 'speaking' || mood === 'thinking';

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${ringDims}`}>
      {/* Subtle animated halo for active states */}
      <motion.div
        aria-hidden="true"
        animate={
          isActive
            ? { scale: [1, 1.15, 1], opacity: [0.35, 0.1, 0.35] }
            : { scale: 1, opacity: 0 }
        }
        transition={{ duration: mood === 'listening' ? 1.1 : 1.7, repeat: isActive ? Infinity : 0, ease: 'easeInOut' }}
        className={`absolute inset-0 rounded-full ${
          mood === 'listening' ? 'bg-rose-500' : 'study-gradient-bg'
        }`}
      />

      <motion.div
        animate={
          mood === 'thinking'
            ? { y: [0, -3, 0], rotate: [0, -2, 2, 0] }
            : mood === 'speaking'
              ? { scale: [1, 1.04, 1] }
              : { y: [0, -1.5, 0] }
        }
        transition={{
          duration: mood === 'thinking' ? 1.6 : mood === 'speaking' ? 0.9 : 3.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className={`relative z-10 ${dims} rounded-2xl study-gradient-bg shadow-md shadow-indigo-600/25 flex items-center justify-center border border-white/25`}
      >
        <svg viewBox="0 0 64 64" className="w-[74%] h-[74%]" fill="none" aria-hidden="true">
          {/* Gentle antenna / cap */}
          <line x1="32" y1="8" x2="32" y2="16" stroke="white" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="7" r="3" fill="#bfdbfe" />

          {/* Visor face */}
          <rect x="10" y="18" width="44" height="32" rx="12" fill="rgba(255,255,255,0.18)" stroke="white" strokeWidth="2.5" />

          {/* Left Eye */}
          <motion.ellipse
            cx="23"
            cy="32"
            rx="3.4"
            ry="4"
            fill="white"
            animate={
              mood === 'thinking'
                ? { cx: [23, 25, 23] }
                : { scaleY: [1, 1, 0.15, 1, 1] }
            }
            transition={{
              duration: mood === 'thinking' ? 1.4 : 4,
              repeat: Infinity,
              times: mood === 'thinking' ? [0, 0.5, 1] : [0, 0.46, 0.5, 0.54, 1],
            }}
          />

          {/* Right Eye */}
          <motion.ellipse
            cx="41"
            cy="32"
            rx="3.4"
            ry="4"
            fill="white"
            animate={
              mood === 'thinking'
                ? { cx: [41, 43, 41] }
                : { scaleY: [1, 1, 0.15, 1, 1] }
            }
            transition={{
              duration: mood === 'thinking' ? 1.4 : 4,
              repeat: Infinity,
              times: mood === 'thinking' ? [0, 0.5, 1] : [0, 0.46, 0.5, 0.54, 1],
            }}
          />

          {/* Mouth reacts to mood */}
          {mood === 'speaking' ? (
            <motion.rect
              x="24"
              y="40"
              width="16"
              height="5"
              rx="2.5"
              fill="white"
              animate={{ scaleY: [0.5, 1.35, 0.6, 1.2, 0.5] }}
              transition={{ duration: 0.65, repeat: Infinity }}
              style={{ transformOrigin: '32px 42.5px' }}
            />
          ) : mood === 'listening' ? (
            <circle cx="32" cy="42" r="3" fill="#fecdd3" />
          ) : mood === 'thinking' ? (
            <line x1="26" y1="42" x2="38" y2="42" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
          ) : (
            <path d="M24 40.5 Q 32 46.5 40 40.5" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
          )}
        </svg>
      </motion.div>
    </div>
  );
}
