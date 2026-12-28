import { DayPeriod } from '@/utils/dateUtils';

interface TimeOfDay3DIconProps {
  period: DayPeriod;
  size?: 'sm' | 'md';
}

/**
 * Glossy 3D-styled layered SVG icons inspired by Flaticon 3D weather/time packs
 * so the top-left header immediately communicates Morning / Afternoon / Evening / Night.
 */
export function TimeOfDay3DIcon({ period, size = 'md' }: TimeOfDay3DIconProps) {
  const dim = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';

  if (period === 'morning') {
    return (
      <svg
        viewBox="0 0 64 64"
        className={`${dim} shrink-0 drop-shadow-sm`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sunMorning" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#EA580C" />
          </radialGradient>
          <linearGradient id="cloudMorning" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E2E8F0" />
          </linearGradient>
          <linearGradient id="bgMorning" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF7ED" />
            <stop offset="100%" stopColor="#FFEDD5" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bgMorning)" />
        {/* 3D Sun */}
        <circle cx="28" cy="27" r="14" fill="url(#sunMorning)" />
        <ellipse cx="24" cy="22" rx="5" ry="3" fill="#FEF9C3" opacity="0.65" />
        {/* Soft 3D Cloud */}
        <path
          d="M22 46h23a7 7 0 0 0 1.2-13.9A10 10 0 0 0 26.8 30a8 8 0 0 0-4.8 16z"
          fill="url(#cloudMorning)"
        />
      </svg>
    );
  }

  if (period === 'afternoon') {
    return (
      <svg
        viewBox="0 0 64 64"
        className={`${dim} shrink-0 drop-shadow-sm`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sunAfternoon" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="50%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#F97316" />
          </radialGradient>
          <linearGradient id="bgAfternoon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EFF6FF" />
            <stop offset="100%" stopColor="#DBEAFE" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bgAfternoon)" />
        {/* Rays */}
        <g stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" opacity="0.85">
          <line x1="32" y1="9" x2="32" y2="13" />
          <line x1="32" y1="51" x2="32" y2="55" />
          <line x1="9" y1="32" x2="13" y2="32" />
          <line x1="51" y1="32" x2="55" y2="32" />
          <line x1="16" y1="16" x2="19" y2="19" />
          <line x1="45" y1="45" x2="48" y2="48" />
          <line x1="48" y1="16" x2="45" y2="19" />
          <line x1="19" y1="45" x2="16" y2="48" />
        </g>
        <circle cx="32" cy="32" r="14" fill="url(#sunAfternoon)" />
        <ellipse cx="27" cy="26" rx="5.5" ry="3.2" fill="#FFFFFF" opacity="0.55" />
      </svg>
    );
  }

  if (period === 'evening') {
    return (
      <svg
        viewBox="0 0 64 64"
        className={`${dim} shrink-0 drop-shadow-sm`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bgEvening" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDF2F8" />
            <stop offset="100%" stopColor="#EDE9FE" />
          </linearGradient>
          <radialGradient id="sunEvening" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="55%" stopColor="#FB7185" />
            <stop offset="100%" stopColor="#9333EA" />
          </radialGradient>
          <linearGradient id="cloudEvening" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F5F3FF" />
            <stop offset="100%" stopColor="#DDD6FE" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bgEvening)" />
        <circle cx="36" cy="28" r="13" fill="url(#sunEvening)" />
        <path
          d="M16 46h25a6.5 6.5 0 0 0 1-12.9 9.5 9.5 0 0 0-18.3-1.9A7.5 7.5 0 0 0 16 46z"
          fill="url(#cloudEvening)"
        />
      </svg>
    );
  }

  // Night
  return (
    <svg
      viewBox="0 0 64 64"
      className={`${dim} shrink-0 drop-shadow-sm`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bgNight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <radialGradient id="moonNight" cx="30%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="65%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bgNight)" />
      <path
        d="M37 16a15 15 0 1 0 13 22.4A12 12 0 0 1 37 16z"
        fill="url(#moonNight)"
      />
      <circle cx="45" cy="19" r="2.2" fill="#FEF08A" />
      <circle cx="20" cy="21" r="1.5" fill="#E0E7FF" opacity="0.85" />
      <circle cx="48" cy="43" r="1.4" fill="#C7D2FE" opacity="0.8" />
    </svg>
  );
}
