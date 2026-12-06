import React from 'react';

interface CategoryLogoProps {
  icon: string;
  clubName?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-7 h-7 rounded-xl',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-11 h-11 rounded-2xl',
};

const BG_THEMES: Record<string, string> = {
  Overview: 'bg-gradient-to-br from-sky-400 to-cyan-400 ring-sky-200/80',
  Flag: 'bg-gradient-to-br from-rose-400 to-orange-400 ring-rose-200/80',
  Mission: 'bg-gradient-to-br from-amber-400 to-orange-400 ring-amber-200/80',
  Rocket: 'bg-gradient-to-br from-amber-400 to-orange-400 ring-amber-200/80',
  Heart: 'bg-gradient-to-br from-pink-400 to-rose-400 ring-pink-200/80',
  Star: 'bg-gradient-to-br from-yellow-400 to-amber-400 ring-yellow-200/80',
  BookOpen: 'bg-gradient-to-br from-sky-400 to-blue-500 ring-sky-200/80',
  Activity: 'bg-gradient-to-br from-emerald-400 to-teal-400 ring-emerald-200/80',
  Palette: 'bg-gradient-to-br from-fuchsia-400 to-pink-500 ring-fuchsia-200/80',
  Bot: 'bg-gradient-to-br from-cyan-400 to-sky-500 ring-cyan-200/80',
  Calculator: 'bg-gradient-to-br from-indigo-400 to-sky-500 ring-indigo-200/80',
  Languages: 'bg-gradient-to-br from-teal-400 to-emerald-500 ring-teal-200/80',
  Music: 'bg-gradient-to-br from-violet-400 to-fuchsia-500 ring-violet-200/80',
  Dumbbell: 'bg-gradient-to-br from-orange-400 to-red-400 ring-orange-200/80',
  Microscope: 'bg-gradient-to-br from-lime-400 to-emerald-500 ring-lime-200/80',
  Globe: 'bg-gradient-to-br from-cyan-400 to-blue-500 ring-cyan-200/80',
  Cpu: 'bg-gradient-to-br from-sky-500 to-indigo-500 ring-sky-200/80',
  Code: 'bg-gradient-to-br from-emerald-400 to-cyan-500 ring-emerald-200/80',
  Sparkles: 'bg-gradient-to-br from-amber-300 to-pink-400 ring-amber-200/80',
};

function resolveVariant(icon: string, clubName?: string): string {
  const lowerName = (clubName || '').toLowerCase();
  if (icon === 'BookOpen' && (lowerName.includes('nhiệm vụ') || lowerName.includes('nhiem vu'))) {
    return 'Mission';
  }
  if (lowerName.includes('sản phẩm cá nhân') || lowerName.includes('san pham ca nhan')) {
    return icon === 'Activity' ? 'Activity' : icon;
  }
  return BG_THEMES[icon] ? icon : 'Star';
}

const CuteIllustration: React.FC<{ variant: string }> = ({ variant }) => {
  switch (variant) {
    case 'Overview':
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <path d="M6 17 L18 7 L30 17" fill="none" stroke="#FFFBEB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="9" y="16" width="18" height="13" rx="4" fill="#FFFFFF" />
          <circle cx="15" cy="21" r="1.4" fill="#0F172A" />
          <circle cx="21" cy="21" r="1.4" fill="#0F172A" />
          <circle cx="13" cy="23" r="1.3" fill="#FDA4AF" />
          <circle cx="23" cy="23" r="1.3" fill="#FDA4AF" />
          <path d="M16 24.2 Q18 26 20 24.2" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="28" cy="9" r="2.2" fill="#FDE047" />
        </svg>
      );

    case 'Flag':
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <line x1="9" y1="8" x2="9" y2="29" stroke="#FFFBEB" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M10 9 Q18 6 27 10 L24.5 15 L27 20 Q18 17 10 20 Z" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="16" cy="14" r="1.1" fill="#0F172A" />
          <circle cx="20.5" cy="14" r="1.1" fill="#0F172A" />
          <path d="M17.2 16 Q18.3 17.3 19.4 16" fill="none" stroke="#0F172A" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="28" cy="25" r="2.3" fill="#FFFFFF" opacity="0.9" />
          <circle cx="14" cy="26" r="1.4" fill="#FEF08A" />
        </svg>
      );

    case 'Mission':
    case 'Rocket':
      return (
        <svg viewBox="0 0 36 36" className="w-[80%] h-[80%]" aria-hidden="true">
          <path d="M18 5 C23 9 25 16 24 23 L12 23 C11 16 13 9 18 5 Z" fill="#FFFFFF" />
          <path d="M12 18 L7 23 L12 23 Z" fill="#F43F5E" />
          <path d="M24 18 L29 23 L24 23 Z" fill="#F43F5E" />
          <path d="M15 24 Q18 31 21 24 Z" fill="#FEF08A" />
          <circle cx="18" cy="14" r="3.3" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.2" />
          <circle cx="17" cy="13.7" r="0.8" fill="#0F172A" />
          <circle cx="19.1" cy="13.7" r="0.8" fill="#0F172A" />
          <path d="M17.2 15.2 Q18 16 18.8 15.2" fill="none" stroke="#0F172A" strokeWidth="1" strokeLinecap="round" />
          <circle cx="8" cy="10" r="1.4" fill="#FEF08A" />
          <circle cx="28" cy="11" r="1.2" fill="#FFFFFF" />
        </svg>
      );

    case 'Heart':
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <path
            d="M18 28.5 C18 28.5 7 21.5 7 13.8 C7 10.2 9.8 7.8 13 7.8 C15.3 7.8 17 9.1 18 10.8 C19 9.1 20.7 7.8 23 7.8 C26.2 7.8 29 10.2 29 13.8 C29 21.5 18 28.5 18 28.5 Z"
            fill="#FFFFFF"
          />
          <circle cx="14.6" cy="15.5" r="1.3" fill="#0F172A" />
          <circle cx="21.4" cy="15.5" r="1.3" fill="#0F172A" />
          <circle cx="12.7" cy="17.5" r="1.4" fill="#FDA4AF" />
          <circle cx="23.3" cy="17.5" r="1.4" fill="#FDA4AF" />
          <path d="M16 18.2 Q18 20.3 20 18.2" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="28" cy="7.5" r="1.7" fill="#FEF08A" />
          <circle cx="7.5" cy="24" r="1.3" fill="#FEF08A" />
        </svg>
      );

    case 'Star':
      return (
        <svg viewBox="0 0 36 36" className="w-[82%] h-[82%]" aria-hidden="true">
          <path
            d="M18 5.5 L21.6 13 L29.8 14 L23.8 19.6 L25.3 27.8 L18 23.8 L10.7 27.8 L12.2 19.6 L6.2 14 L14.4 13 Z"
            fill="#FFFFFF"
            stroke="#FEF9C3"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="15.2" cy="16.5" r="1.25" fill="#0F172A" />
          <circle cx="20.8" cy="16.5" r="1.25" fill="#0F172A" />
          <circle cx="13.4" cy="18.3" r="1.3" fill="#FB7185" />
          <circle cx="22.6" cy="18.3" r="1.3" fill="#FB7185" />
          <path d="M16.2 19.2 Q18 21 19.8 19.2" fill="none" stroke="#0F172A" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'BookOpen':
      return (
        <svg viewBox="0 0 36 36" className="w-[80%] h-[80%]" aria-hidden="true">
          <path d="M6 10 Q12 8 18 11.5 Q24 8 30 10 L30 25.5 Q24 23.5 18 27 Q12 23.5 6 25.5 Z" fill="#FFFFFF" />
          <line x1="18" y1="11.5" x2="18" y2="27" stroke="#BAE6FD" strokeWidth="1.6" />
          <circle cx="12" cy="17.5" r="1.1" fill="#0F172A" />
          <circle cx="24" cy="17.5" r="1.1" fill="#0F172A" />
          <path d="M10.5 19.8 Q12 21 13.5 19.8" fill="none" stroke="#0F172A" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M22.5 19.8 Q24 21 25.5 19.8" fill="none" stroke="#0F172A" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="26" cy="8.5" r="2.1" fill="#FDE047" />
        </svg>
      );

    case 'Activity':
    case 'Palette':
      return (
        <svg viewBox="0 0 36 36" className="w-[80%] h-[80%]" aria-hidden="true">
          <path
            d="M18 7 C11.5 7 7 11.5 7 17.5 C7 23.5 11.8 28 17.5 28 C19.5 28 20.6 26.7 20.2 25.2 C19.9 24.1 20.8 23 22 23 L24.5 23 C27.2 23 29 21 29 18 C29 11.8 24.2 7 18 7 Z"
            fill="#FFFFFF"
          />
          <circle cx="13" cy="13" r="2" fill="#FB7185" />
          <circle cx="18.5" cy="11.5" r="2" fill="#FBBF24" />
          <circle cx="23.5" cy="14" r="2" fill="#38BDF8" />
          <circle cx="14.5" cy="19.5" r="1.1" fill="#0F172A" />
          <circle cx="19.5" cy="19.5" r="1.1" fill="#0F172A" />
          <path d="M15.8 21.5 Q17 22.8 18.2 21.5" fill="none" stroke="#0F172A" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case 'Bot':
    case 'Cpu':
    case 'Code':
      return (
        <svg viewBox="0 0 36 36" className="w-[80%] h-[80%]" aria-hidden="true">
          <line x1="18" y1="6" x2="18" y2="10" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="18" cy="5.8" r="2" fill="#FEF08A" />
          <rect x="8" y="10" width="20" height="17" rx="6" fill="#FFFFFF" />
          <rect x="11" y="13.5" width="14" height="8" rx="3" fill="#0EA5E9" />
          <circle cx="15" cy="17.2" r="1.4" fill="#FEF08A" />
          <circle cx="21" cy="17.2" r="1.4" fill="#FEF08A" />
          <path d="M16 19.6 Q18 21 20 19.6" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="7" cy="18.5" r="1.6" fill="#BAE6FD" />
          <circle cx="29" cy="18.5" r="1.6" fill="#BAE6FD" />
        </svg>
      );

    case 'Globe':
    case 'Languages':
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <circle cx="18" cy="18" r="10.5" fill="#FFFFFF" />
          <path d="M10 14 Q15 11 19 15 Q22 18 26 14" fill="none" stroke="#34D399" strokeWidth="3" strokeLinecap="round" />
          <path d="M11 22 Q16 25 22 21" fill="none" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="14.5" cy="17" r="1.2" fill="#0F172A" />
          <circle cx="21.5" cy="17" r="1.2" fill="#0F172A" />
          <path d="M16.5 19.5 Q18 21 19.5 19.5" fill="none" stroke="#0F172A" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="28" cy="8" r="1.6" fill="#FEF08A" />
        </svg>
      );

    case 'Music':
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <path d="M14 23 L14 10 L26 8 L26 21" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="11.5" cy="24" r="3.6" fill="#FFFFFF" />
          <circle cx="23.5" cy="22" r="3.6" fill="#FFFFFF" />
          <circle cx="10.6" cy="23.6" r="0.8" fill="#0F172A" />
          <circle cx="12.5" cy="23.6" r="0.8" fill="#0F172A" />
          <circle cx="28" cy="10" r="1.6" fill="#FEF08A" />
        </svg>
      );

    case 'Sparkles':
      return (
        <svg viewBox="0 0 36 36" className="w-[80%] h-[80%]" aria-hidden="true">
          <path d="M18 6 L20.6 13.4 L28 16 L20.6 18.6 L18 26 L15.4 18.6 L8 16 L15.4 13.4 Z" fill="#FFFFFF" />
          <circle cx="16.4" cy="15.3" r="1" fill="#0F172A" />
          <circle cx="19.6" cy="15.3" r="1" fill="#0F172A" />
          <path d="M16.8 17.2 Q18 18.3 19.2 17.2" fill="none" stroke="#0F172A" strokeWidth="1" strokeLinecap="round" />
          <circle cx="27" cy="9" r="2" fill="#FEF08A" />
          <circle cx="10" cy="26" r="1.8" fill="#FEF08A" />
        </svg>
      );

    case 'Calculator':
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <rect x="9" y="6" width="18" height="24" rx="4.5" fill="#FFFFFF" />
          <rect x="12" y="9" width="12" height="5.5" rx="1.8" fill="#38BDF8" />
          <circle cx="14" cy="18.5" r="1.5" fill="#FB7185" />
          <circle cx="18" cy="18.5" r="1.5" fill="#FBBF24" />
          <circle cx="22" cy="18.5" r="1.5" fill="#34D399" />
          <circle cx="14" cy="23.5" r="1.5" fill="#60A5FA" />
          <circle cx="18" cy="23.5" r="1.5" fill="#A78BFA" />
          <circle cx="22" cy="23.5" r="1.5" fill="#F472B6" />
        </svg>
      );

    case 'Microscope':
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <path d="M10 27 L26 27" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <path d="M21 10 C25 12 26 19 21 24" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="13" y="8" width="6" height="12" rx="2.5" transform="rotate(-20 16 14)" fill="#FFFFFF" />
          <circle cx="15" cy="14" r="1.1" fill="#0F172A" />
          <circle cx="26" cy="9" r="2" fill="#FEF08A" />
        </svg>
      );

    case 'Dumbbell':
      return (
        <svg viewBox="0 0 36 36" className="w-[80%] h-[80%]" aria-hidden="true">
          <rect x="6" y="13" width="4.5" height="10" rx="2" fill="#FFFFFF" />
          <rect x="25.5" y="13" width="4.5" height="10" rx="2" fill="#FFFFFF" />
          <rect x="10.5" y="16" width="15" height="4" rx="1.5" fill="#FEF08A" />
          <circle cx="18" cy="11" r="2.2" fill="#FFFFFF" />
          <circle cx="27" cy="8.5" r="1.5" fill="#FEF08A" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" aria-hidden="true">
          <circle cx="18" cy="18" r="10.5" fill="#FFFFFF" />
          <circle cx="14.5" cy="16.5" r="1.3" fill="#0F172A" />
          <circle cx="21.5" cy="16.5" r="1.3" fill="#0F172A" />
          <circle cx="12.5" cy="18.6" r="1.4" fill="#FDA4AF" />
          <circle cx="23.5" cy="18.6" r="1.4" fill="#FDA4AF" />
          <path d="M15.8 19.5 Q18 21.6 20.2 19.5" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="27.5" cy="8.5" r="1.8" fill="#FEF08A" />
        </svg>
      );
  }
};

export const CategoryLogo: React.FC<CategoryLogoProps> = ({
  icon,
  clubName,
  size = 'sm',
  className = '',
}) => {
  const variant = resolveVariant(icon, clubName);
  const bgClass = BG_THEMES[variant] || BG_THEMES.Star;

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ring-2 shadow-sm ${SIZE_CLASSES[size]} ${bgClass} ${className}`}
    >
      <CuteIllustration variant={variant} />
    </span>
  );
};

export default CategoryLogo;
