import { EquipmentSlot } from '../types/game';

interface ItemIconProps {
  visualStyle?: string;
  slot?: EquipmentSlot;
  className?: string;
}

export function ItemIcon({ visualStyle, slot, className = 'w-7 h-7' }: ItemIconProps) {
  if (visualStyle === 'reencarnacion_1') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* 1 Angel Wing Left (no halo, no pentagram) */}
        <path
          d="M17 19C11.5 11.5 4.2 10.5 2.5 14.2C5.2 17.8 9.8 20.5 16.2 21.5Z"
          fill="#FEF9EE"
          stroke="#BAE6FD"
          strokeWidth="1.15"
        />
        <path
          d="M15 19.6C10.8 16.5 7 15.6 4.6 15.8"
          stroke="#CBD5E1"
          strokeWidth="0.75"
          strokeLinecap="round"
        />
        {/* 1 Bat Wing Right */}
        <path
          d="M19 19C24.5 11.5 31.8 10.5 33.5 14.2C30.4 16.8 27.6 16.4 25.5 19.2C23.5 17.6 21.4 19.8 19.8 21.5Z"
          fill="#312E81"
          stroke="#818CF8"
          strokeWidth="1.15"
        />
        <path
          d="M20.8 19.4C24.5 16 28 14.8 31 14.6"
          stroke="#6366F1"
          strokeWidth="0.75"
          strokeLinecap="round"
        />
        {/* Tier 1 sky-silver core gem */}
        <circle cx="18" cy="20" r="2.3" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" />
      </svg>
    );
  }

  if (visualStyle === 'reencarnacion_2') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Celestial White Halo (Reencarnación 2 has halo, no pentagram) */}
        <ellipse cx="18" cy="7.5" rx="6.2" ry="2.1" stroke="#FFFFFF" strokeWidth="1.75" />
        {/* 2 Angel Wings Left */}
        <path
          d="M17 18.2C11.8 11.2 4.8 9.8 2.8 13C5.8 16 9.8 18 16.2 19.6Z"
          fill="#FEF9EE"
          stroke="#FDE68A"
          strokeWidth="1.05"
        />
        <path
          d="M16.5 21C11 17.5 5.2 18 3.8 20.8C6.8 22.8 11.2 22.8 16.2 22.5Z"
          fill="#F1F5F9"
          stroke="#CBD5E1"
          strokeWidth="0.95"
        />
        {/* 2 Bat Wings Right */}
        <path
          d="M19 18.2C24.2 11.2 31.2 9.8 33.2 13C30.2 15.5 27.2 15 25.2 17.6C23.2 16 21.2 18 19.8 19.6Z"
          fill="#312E81"
          stroke="#A78BFA"
          strokeWidth="1.05"
        />
        <path
          d="M19.5 21C25 17.5 30.8 18 32.2 20.8C29.2 22.4 26.8 21.8 25.2 23C23.4 21.8 21.4 22.4 19.8 22.5Z"
          fill="#1E1B4B"
          stroke="#8B5CF6"
          strokeWidth="0.95"
        />
        {/* Tier 2 violet-gold core gem */}
        <circle cx="18" cy="20.6" r="2.3" fill="#A855F7" stroke="#FDE68A" strokeWidth="1" />
      </svg>
    );
  }

  if (visualStyle === 'reencarnacion_3' || slot === 'alas') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Celestial White Halo */}
        <ellipse cx="18" cy="6.8" rx="6.5" ry="2.2" stroke="#FFFFFF" strokeWidth="1.8" />
        {/* Subtle ground pentagram ring hint */}
        <ellipse
          cx="18"
          cy="30.5"
          rx="8.5"
          ry="2.2"
          fill="#EC4899"
          fillOpacity="0.18"
          stroke="#F472B6"
          strokeWidth="1"
        />
        {/* 3 Angel Wings Left */}
        <path
          d="M17 17.5C12 10.5 5 8.5 3 11.5C6 14.5 10 16.5 16 18.5Z"
          fill="#FEF9EE"
          stroke="#FDE68A"
          strokeWidth="1"
        />
        <path
          d="M16.5 19.5C11 15.5 5 15.5 3.5 18C6.5 20 11 20.5 16 21Z"
          fill="#F8FAFC"
          stroke="#E2E8F0"
          strokeWidth="0.9"
        />
        <path
          d="M16 21.5C11 20.5 6.5 22 5 24.5C8 25.3 12.5 24 16 22.7Z"
          fill="#F1F5F9"
          stroke="#CBD5E1"
          strokeWidth="0.8"
        />
        {/* 3 Bat Wings Right */}
        <path
          d="M19 17.5C24 10.5 31 8.5 33 11.5C30 14 27 13.5 25 16C23 14.5 21 16.5 19.5 18.5Z"
          fill="#312E81"
          stroke="#A78BFA"
          strokeWidth="1"
        />
        <path
          d="M19.5 19.5C25 15.5 31 15.5 32.5 18C29.5 19.5 27 19 25.5 20.5C23.5 19.5 21.5 20.5 19.5 21Z"
          fill="#1E1B4B"
          stroke="#8B5CF6"
          strokeWidth="0.9"
        />
        <path
          d="M19.5 21.5C24.5 20.5 29.5 22 31 24.5C28 24.9 24 23.5 19.5 22.7Z"
          fill="#0F172A"
          stroke="#7C3AED"
          strokeWidth="0.8"
        />
        {/* Core gem */}
        <circle cx="18" cy="20" r="2.3" fill="#F472B6" stroke="#FDE68A" strokeWidth="1" />
      </svg>
    );
  }

  if (visualStyle === 'purple_speed_cap') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Purple backwards cap dome & back visor */}
        <path
          d="M8 20C8 12.5 12.5 8 18.5 8C24.5 8 28 12.5 28 19.5L32 21.5C32 23 29 24 25 23.5H10C8.5 22.5 8 21 8 20Z"
          fill="#6D28D9"
          stroke="#DDD6FE"
          strokeWidth="1.3"
        />
        {/* Cap seam & front cutout */}
        <path d="M18.5 8C19.5 12 19.5 16 19 20" stroke="#C4B5FD" strokeWidth="1" opacity="0.7" />
        <path
          d="M12.5 19.5C13 14.5 15.5 12.5 18.2 13C17 15.5 18 19 19.5 22.5"
          fill="#7E22CE"
          stroke="#D8B4FE"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Swept long purple lock */}
        <path
          d="M15.5 13.5C18 16.5 18.5 23 16.8 30C14.8 25.5 14 20 13.5 16.5Z"
          fill="#A855F7"
          stroke="#E9D5FF"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Speed lines */}
        <path d="M4 15H9M3 19H7" stroke="#A78BFA" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (visualStyle === 'black_skull_hood') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Pointed black hood draping to shoulders */}
        <path
          d="M18 4C13 8 9.5 13 9 20L5 28.5C9.5 30.5 14 31 18 31C22 31 26.5 30.5 31 28.5L27 20C26.5 13 23 8 18 4Z"
          fill="#14161F"
          stroke="#64748B"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Shadowed hood opening */}
        <ellipse cx="18" cy="18.5" rx="5.5" ry="6.5" fill="#06070B" stroke="#334155" strokeWidth="1" />
        {/* Draped shoulder folds */}
        <path d="M10 23.5C13 26.5 23 26.5 26 23.5" stroke="#475569" strokeWidth="1.1" strokeLinecap="round" />
        {/* Ivory skull on right shoulder */}
        <g transform="translate(26.5, 24.5)">
          <circle cx="0" cy="-1.2" r="3.6" fill="#EBE3D2" stroke="#1E293B" strokeWidth="0.9" />
          <rect x="-2.1" y="1.4" width="4.2" height="2.2" rx="0.7" fill="#EBE3D2" stroke="#1E293B" strokeWidth="0.8" />
          <circle cx="-1.3" cy="-1" r="0.9" fill="#0F172A" />
          <circle cx="1.3" cy="-1" r="0.9" fill="#0F172A" />
          <path d="M0 0.2L-0.5 1.1H0.5Z" fill="#0F172A" />
        </g>
      </svg>
    );
  }

  if (visualStyle === 'gold_trimmed_skull_hood') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Jet-black faceted gothic hood & shoulder mantle */}
        <path
          d="M18 4L10.5 9.5L8.2 19.5L4.5 28.5L11.5 31.2H24.5L31.5 28.5L27.8 19.5L25.5 9.5L18 4Z"
          fill="#0B0D14"
          stroke="#334155"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Shadowed hood opening */}
        <path
          d="M18 9.2L12.5 13L11.8 21.8L15 24.4H21L24.2 21.8L23.5 13L18 9.2Z"
          fill="#040508"
        />
        {/* Iconic bright yellow-gold front hood border framing the face */}
        <path
          d="M13.6 24.2L10.6 21.2L12 12.2L18 8.2L24 12.2L25.4 21.2L22.4 24.2"
          stroke="#FACC15"
          strokeWidth="2.3"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Yellow-gold shoulder bands (left & right) + chest collar chevron */}
        <path d="M4.8 27.6L11.2 26.8" stroke="#FACC15" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M24.8 26.8L31.2 27.6" stroke="#FACC15" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M13.5 27.6L18 29.8L22.5 27.6" stroke="#FDE047" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        {/* Sculpted ivory skull on the right shoulder */}
        <g transform="translate(26.8, 22.8)">
          <circle cx="0" cy="-1.2" r="3.7" fill="#F3EBDD" stroke="#111827" strokeWidth="0.95" />
          <rect x="-2.1" y="1.4" width="4.2" height="2.2" rx="0.7" fill="#F3EBDD" stroke="#111827" strokeWidth="0.85" />
          <circle cx="-1.3" cy="-1" r="0.95" fill="#090D16" />
          <circle cx="1.3" cy="-1" r="0.95" fill="#090D16" />
          <path d="M0 0.2L-0.5 1.1H0.5Z" fill="#090D16" />
        </g>
      </svg>
    );
  }

  if (visualStyle === 'arthur_gold_crown' || visualStyle === 'royal_crown_percent') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Pure 24K royal gold radiance */}
        <circle cx="18" cy="19" r="12.5" fill="#FBBF24" fillOpacity="0.18" />
        {/* Pure sculpted gold filigree open crown (Corona del Rey Arturo) */}
        <path
          d="M7 25.5L5.2 12.2L10.5 19.2L13.5 11.2L18 16.5L22.5 11.2L25.5 19.2L30.8 12.2L29 25.5H7Z"
          fill="#D97706"
          stroke="#FEF08A"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Tall ornate central fleur-de-lis pure gold crest */}
        <path
          d="M14.2 21C14 15.8 15.5 11.5 18 7.5C20.5 11.5 22 15.8 21.8 21Z"
          fill="#FBBF24"
          stroke="#FEF9C3"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Curling baroque scrollwork side petals */}
        <path
          d="M14.5 18.8C11.5 17.8 11 14 13.4 13.8C14.8 13.7 15.2 15.5 14.5 16.8"
          stroke="#FDE68A"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M21.5 18.8C24.5 17.8 25 14 22.6 13.8C21.2 13.7 20.8 15.5 21.5 16.8"
          stroke="#FDE68A"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        {/* Double embossed pure gold base band & medallions */}
        <rect x="6.5" y="23.2" width="23" height="5.2" rx="1.5" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.2" />
        <line x1="7.5" y1="26.8" x2="28.5" y2="26.8" stroke="#92400E" strokeWidth="1.1" />
        <circle cx="18" cy="25" r="1.8" fill="#FEF08A" stroke="#B45309" strokeWidth="0.7" />
        <circle cx="11.2" cy="25" r="1.4" fill="#FDE68A" stroke="#B45309" strokeWidth="0.6" />
        <circle cx="24.8" cy="25" r="1.4" fill="#FDE68A" stroke="#B45309" strokeWidth="0.6" />
      </svg>
    );
  }

  if (visualStyle === 'imperial_crimson_crown') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Imperial crimson & gold glow */}
        <circle cx="18" cy="19.5" r="12.5" fill="#DC2626" fillOpacity="0.16" />
        {/* Plush crimson velvet inner dome */}
        <path
          d="M8 23.5C8.6 15.2 12.6 12.2 18 12.2C23.4 12.2 27.4 15.2 28 23.5H8Z"
          fill="#B91C1C"
          stroke="#7F1D1D"
          strokeWidth="0.9"
        />
        {/* Golden imperial arches curving over the red velvet */}
        <path
          d="M7.5 22.5C6.8 14.2 10.6 9.5 14.8 10.2C16.6 10.5 17.5 12 18 13.4C18.5 12 19.4 10.5 21.2 10.2C25.4 9.5 29.2 14.2 28.5 22.5"
          stroke="#F59E0B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M13 22.5C12.2 14.8 14.8 10.8 18 13.2C21.2 10.8 23.8 14.8 23 22.5"
          stroke="#FBBF24"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* White pearls along the gold arches */}
        <circle cx="9.6" cy="12.2" r="1.05" fill="#FFFFFF" />
        <circle cx="13.2" cy="10.4" r="1.05" fill="#FFFFFF" />
        <circle cx="22.8" cy="10.4" r="1.05" fill="#FFFFFF" />
        <circle cx="26.4" cy="12.2" r="1.05" fill="#FFFFFF" />
        {/* Top golden orb & Maltese cross */}
        <circle cx="18" cy="11.2" r="2" fill="#F59E0B" stroke="#FEF08A" strokeWidth="0.8" />
        <path d="M18 4.4V9.4M15.8 6.6H20.2" stroke="#FEF08A" strokeWidth="1.7" strokeLinecap="round" />
        {/* Wide golden circlet with braided trim + rubies & sapphires */}
        <rect x="6.5" y="22.4" width="23" height="6.4" rx="1.5" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.2" />
        <line x1="7.2" y1="23.8" x2="28.8" y2="23.8" stroke="#92400E" strokeWidth="0.9" strokeDasharray="1.5 1.2" />
        <line x1="7.2" y1="27.5" x2="28.8" y2="27.5" stroke="#92400E" strokeWidth="0.9" strokeDasharray="1.5 1.2" />
        <rect x="16.1" y="24.5" width="3.8" height="2.4" rx="0.6" fill="#DC2626" stroke="#FEE2E2" strokeWidth="0.6" />
        <circle cx="11.6" cy="25.7" r="1.35" fill="#1D4ED8" stroke="#BFDBFE" strokeWidth="0.6" />
        <circle cx="24.4" cy="25.7" r="1.35" fill="#1D4ED8" stroke="#BFDBFE" strokeWidth="0.6" />
      </svg>
    );
  }

  if (
    visualStyle === 'skill_book_crit' ||
    visualStyle === 'skill_book_slow' ||
    visualStyle === 'skill_book_burn'
  ) {
    const isCrit = visualStyle === 'skill_book_crit';
    const isSlow = visualStyle === 'skill_book_slow';
    const coverFill = isCrit ? '#3B230A' : isSlow ? '#0D2940' : '#431407';
    const borderColor = isCrit ? '#FBBF24' : isSlow ? '#38BDF8' : '#FB923C';
    const runeColor = isCrit ? '#FEF08A' : isSlow ? '#BAE6FD' : '#FDBA74';

    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Book aura */}
        <circle cx="18" cy="18" r="13" fill={borderColor} fillOpacity="0.14" />
        {/* Spine & leather cover */}
        <rect
          x="7.5"
          y="5.5"
          width="21"
          height="25"
          rx="2.6"
          fill={coverFill}
          stroke={borderColor}
          strokeWidth="1.5"
        />
        {/* Spine vertical ridge */}
        <line x1="11.5" y1="6.2" x2="11.5" y2="29.8" stroke={borderColor} strokeWidth="1.2" opacity="0.75" />
        {/* White parchment page edge */}
        <path d="M27.5 8.5V27.5" stroke="#F8FAFC" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
        {/* Golden clasp */}
        <rect x="26" y="16" width="3.5" height="4" rx="1" fill="#F59E0B" stroke="#FEF08A" strokeWidth="0.8" />
        {/* Skill Rune Crest */}
        {isCrit ? (
          <path
            d="M19.5 11.5L21 16L25.5 17.5L21 19L19.5 23.5L18 19L13.5 17.5L18 16L19.5 11.5Z"
            fill={runeColor}
            stroke="#F59E0B"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        ) : isSlow ? (
          <g stroke={runeColor} strokeWidth="1.5" strokeLinecap="round">
            <line x1="19.5" y1="11.5" x2="19.5" y2="24.5" />
            <line x1="13.8" y1="14.8" x2="25.2" y2="21.2" />
            <line x1="25.2" y1="14.8" x2="13.8" y2="21.2" />
            <circle cx="19.5" cy="18" r="2.2" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="1" />
          </g>
        ) : (
          <path
            d="M19.5 11C22.4 13.8 24 16.5 23.8 19.6C23.6 22.4 21.8 24.4 19.5 24.4C17 24.4 15.2 22.4 15.2 19.8C15.2 17.6 16.5 15.6 17.8 14.3C17.8 15.8 18.6 16.6 19.4 16.6C19 14.6 19 12.6 19.5 11Z"
            fill={runeColor}
            stroke="#F97316"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        )}
      </svg>
    );
  }

  if (visualStyle === 'futuristic_helmet') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Matte titanium enclosed helmet shell */}
        <path
          d="M9 19C9 11.5 13 7 18 7C23 7 27 11.5 27 19L25 27L18 29.5L11 27L9 19Z"
          fill="#334155"
          stroke="#94A3B8"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Smoked tactical visor */}
        <path
          d="M10.5 16.5C13 14.5 23 14.5 25.5 16.5L24.5 21C21.5 22 14.5 22 11.5 21L10.5 16.5Z"
          fill="#0B1322"
          stroke="#64748B"
          strokeWidth="0.9"
        />
        {/* Crisp ice-white LED brow & cheek strips */}
        <path d="M11.5 14.5Q18 12.2 24.5 14.5" stroke="#E8F6FF" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M13 24.5H23" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="9.2" cy="18.5" r="1.1" fill="#E8F6FF" />
        <circle cx="26.8" cy="18.5" r="1.1" fill="#E8F6FF" />
      </svg>
    );
  }

  if (visualStyle === 'futuristic_chest') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Carbon-hex undersuit & sleek flat-angled titanium cuirass */}
        <path
          d="M11 8L15 6.5H21L25 8L29.5 13.5L25.5 17.5V28.5H10.5V17.5L6.5 13.5L11 8Z"
          fill="#263142"
          stroke="#94A3B8"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Unified flat-angled tactical chestplate & abs segments */}
        <path d="M12.5 11.5H23.5L22 20H14L12.5 11.5Z" fill="#475569" stroke="#CBD5E1" strokeWidth="0.9" />
        <rect x="14.5" y="21.5" width="7" height="2.2" rx="0.6" fill="#334155" />
        <rect x="14.5" y="25" width="7" height="2.2" rx="0.6" fill="#334155" />
        {/* Crisp ice-white clavicle & flank LED lines */}
        <path d="M11.5 11.5L15.2 13.8M24.5 11.5L20.8 13.8" stroke="#E8F6FF" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M12 20.5L13.6 24M24 20.5L22.4 24" stroke="#E8F6FF" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M16 27.5H20" stroke="#E8F6FF" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (visualStyle === 'futuristic_gloves') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Armored futuristic forearm vambrace & glove */}
        <path
          d="M11.5 15V9.5H14.5V14H16.5V8H19.5V14H21.5V9.5H24.5V21.5L22.5 29H13.5L10.5 21V15H11.5Z"
          fill="#334155"
          stroke="#94A3B8"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Titanium knuckle & wrist armor */}
        <rect x="12" y="16" width="12" height="4" rx="1" fill="#475569" stroke="#CBD5E1" strokeWidth="0.8" />
        {/* Ice-white LED forearm & knuckle accent */}
        <path d="M14.5 18H21.5" stroke="#E8F6FF" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M18 22.5V27" stroke="#E8F6FF" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (visualStyle === 'futuristic_greaves') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Carbon-hex tactical trousers & contoured titanium thigh plates */}
        <path
          d="M10 7.5H26L25 29H19.5L18 18.5L16.5 29H11L10 7.5Z"
          fill="#263142"
          stroke="#94A3B8"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Knee armor caps */}
        <rect x="11.5" y="18.5" width="4.5" height="4.5" rx="1" fill="#475569" stroke="#CBD5E1" strokeWidth="0.8" />
        <rect x="20" y="18.5" width="4.5" height="4.5" rx="1" fill="#475569" stroke="#CBD5E1" strokeWidth="0.8" />
        {/* Ice-white LED side thigh strips */}
        <path d="M12.2 11V16.5M23.8 11V16.5" stroke="#E8F6FF" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M12.5 19.5H15M21 19.5H23.5" stroke="#E8F6FF" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (visualStyle === 'futuristic_boots') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Futuristic armored combat boot & shin guard */}
        <path
          d="M13 7.5H22V21L28.5 24.5V28.5H11V22.5L13 19V7.5Z"
          fill="#334155"
          stroke="#94A3B8"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Reinforced dark sole */}
        <rect x="11" y="26.5" width="17.5" height="2.4" rx="0.8" fill="#1E293B" />
        {/* Ice-white LED shin & ankle accent */}
        <path d="M17.5 10.5V19" stroke="#E8F6FF" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M14.5 23.5H21.5" stroke="#E8F6FF" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (slot === 'casco' || visualStyle === 'iron_helm') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M9 21V16C9 10.5 13 7 18 7C23 7 27 10.5 27 16V21L24 27H20V21H16V27H12L9 21Z"
          fill="#94A3B8"
          stroke="#E2E8F0"
          strokeWidth="1.4"
        />
        <path d="M18 5V14" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M10 17H26" stroke="#FBBF24" strokeWidth="1.5" />
      </svg>
    );
  }

  if (slot === 'pechera' || visualStyle === 'steel_chest') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M10 9L14 7L18 10L22 7L26 9L29 14L25 17V28H11V17L7 14L10 9Z"
          fill="#64748B"
          stroke="#E2E8F0"
          strokeWidth="1.4"
        />
        <path d="M13 13H23L18 18L13 13Z" fill="#FBBF24" />
      </svg>
    );
  }

  if (slot === 'guantes' || visualStyle === 'leather_gloves') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 16V10H15V15H17V8H20V15H22V10H25V21L23 28H13L10 21V15H12Z"
          fill="#92400E"
          stroke="#FDE68A"
          strokeWidth="1.3"
        />
        <rect x="12" y="23" width="12" height="3" fill="#D97706" />
      </svg>
    );
  }

  if (slot === 'grebas' || visualStyle === 'iron_greaves') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M10 8H26L25 29H19.5L18 18L16.5 29H11L10 8Z"
          fill="#475569"
          stroke="#CBD5E1"
          strokeWidth="1.4"
        />
        <circle cx="13.5" cy="18.5" r="2" fill="#FBBF24" />
        <circle cx="22.5" cy="18.5" r="2" fill="#FBBF24" />
      </svg>
    );
  }

  if (slot === 'botas' || visualStyle === 'travel_boots') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M11 8H20V21L27 24V28H10V8Z"
          fill="#78350F"
          stroke="#FCD34D"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect x="10" y="25.5" width="17" height="2.5" fill="#334155" />
      </svg>
    );
  }

  if (visualStyle === 'sentinel_heart_necklace') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Radiant outer halo behind relic */}
        <circle cx="18" cy="23.5" r="9.5" fill="#38BDF8" fillOpacity="0.18" />
        {/* Fine gold-white chain */}
        <path
          d="M8.5 6.5C8.5 14 13 18.5 18 18.5C23 18.5 27.5 14 27.5 6.5"
          stroke="#FDE68A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Miniature golden wings flanking the shield crest */}
        <path
          d="M13 21.5L6.5 17.5L8.2 22.8L12.8 24.5Z"
          fill="#FEF3C7"
          stroke="#F59E0B"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <path
          d="M23 21.5L29.5 17.5L27.8 22.8L23.2 24.5Z"
          fill="#FEF3C7"
          stroke="#F59E0B"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Shield-shaped mythic gold bezel */}
        <path
          d="M18 17.2L23.6 19.6V24.6C23.6 28 21 30.8 18 32.2C15 30.8 12.4 28 12.4 24.6V19.6L18 17.2Z"
          fill="#1E1B3A"
          stroke="#FCD34D"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Luminous dawn crystal heart */}
        <polygon points="18,19.8 21.2,24 18,29.4 14.8,24" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="0.9" />
        <polygon points="18,21.2 19.8,24 18,27.2 16.2,24" fill="#FFFFFF" />
      </svg>
    );
  }

  if (slot === 'collar' || visualStyle?.includes('necklace')) {
    const gemColor =
      visualStyle === 'crimson_necklace'
        ? '#F43F5E'
        : visualStyle === 'guardian_necklace'
          ? '#38BDF8'
          : visualStyle === 'arcane_necklace'
            ? '#D946EF'
            : visualStyle === 'wind_necklace'
              ? '#34D399'
              : '#F59E0B';
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Ornate golden chain */}
        <path
          d="M9 7C9 15 13 20 18 20C23 20 27 15 27 7"
          stroke="#FBBF24"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="2 1.8"
        />
        {/* Pendant bezel */}
        <polygon
          points="18,18.5 23.5,24.5 18,31.5 12.5,24.5"
          fill="#1E1B2E"
          stroke="#FCD34D"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Glowing pendant gem */}
        <polygon points="18,21 21.2,24.5 18,28.8 14.8,24.5" fill={gemColor} />
        <circle cx="17.2" cy="23.4" r="1.1" fill="#FFFFFF" opacity="0.85" />
      </svg>
    );
  }

  if (slot === 'anillo1' || slot === 'anillo2' || visualStyle?.includes('ring')) {
    const gemColor =
      visualStyle === 'crimson_ring'
        ? '#F43F5E'
        : visualStyle === 'bastion_ring'
          ? '#38BDF8'
          : visualStyle === 'arcane_ring'
            ? '#D946EF'
            : visualStyle === 'wind_ring'
              ? '#34D399'
              : '#F59E0B';
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Subtle luminous aura behind the bracelet */}
        <ellipse cx="18" cy="19.5" rx="12" ry="8.5" fill={gemColor} fillOpacity="0.18" />
        {/* Back inner rim of curved wrist cuff */}
        <path
          d="M7.5 16.5C7.5 11.8 12.2 9.2 18 9.2C23.8 9.2 28.5 11.8 28.5 16.5"
          stroke="#92400E"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M9 15.8C9.8 12.8 13.6 11 18 11C22.4 11 26.2 12.8 27 15.8"
          stroke="#FDE68A"
          strokeWidth="1"
          opacity="0.7"
          strokeLinecap="round"
        />
        {/* Wide sculpted metallic bracelet front cuff */}
        <path
          d="M6.5 16.5C6.5 21.8 11.6 25.4 18 25.4C24.4 25.4 29.5 21.8 29.5 16.5L28.6 22.4C28.6 26.8 23.8 29.8 18 29.8C12.2 29.8 7.4 26.8 7.4 22.4L6.5 16.5Z"
          fill="#262033"
          stroke="#F59E0B"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Upper & lower golden filigree borders */}
        <path
          d="M7.2 17.5C8.5 21.7 12.8 24.4 18 24.4C23.2 24.4 27.5 21.7 28.8 17.5"
          stroke="#FEF08A"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Center and flanking inlaid glowing gem sockets */}
        <polygon
          points="18,22.2 21.2,25.5 18,28.8 14.8,25.5"
          fill={gemColor}
          stroke="#FEF3C7"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <circle cx="17.3" cy="24.7" r="0.9" fill="#FFFFFF" opacity="0.9" />
        <circle cx="11.2" cy="23.4" r="2.1" fill={gemColor} stroke="#FCD34D" strokeWidth="0.85" />
        <circle cx="24.8" cy="23.4" r="2.1" fill={gemColor} stroke="#FCD34D" strokeWidth="0.85" />
      </svg>
    );
  }

  if (visualStyle === 'oak_shield') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 8H28V18C28 24 22 28.5 18 30C14 28.5 8 24 8 18V8Z"
          fill="#7C2D12"
          stroke="#FBBF24"
          strokeWidth="1.8"
        />
        <circle cx="18" cy="17" r="3.5" fill="#CBD5E1" stroke="#FBBF24" strokeWidth="1.2" />
      </svg>
    );
  }

  if (visualStyle === 'shadow_dagger') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path d="M27 7L15 19L17 21L29 9L27 7Z" fill="#6D28D9" stroke="#DDD6FE" strokeWidth="1.3" />
        <path d="M12 16L20 24" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M14 22L9 27" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (visualStyle === 'archer_bow') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M11 6C22 9 27 15 27 18C27 21 22 27 11 30"
          stroke="#92400E"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M11 6C21 9.5 25.5 15 25.5 18C25.5 21 21 26.5 11 30"
          stroke="#34D399"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line x1="11.5" y1="6.5" x2="11.5" y2="29.5" stroke="#A7F3D0" strokeWidth="1.1" />
        <line x1="8" y1="18" x2="30" y2="18" stroke="#FDE68A" strokeWidth="1.5" />
        <polygon points="31,18 26,15.5 26,20.5" fill="#34D399" />
      </svg>
    );
  }

  if (visualStyle === 'knight_greatsword') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M29 5L14 20L16 22L31 7L29 5Z"
          fill="#E2E8F0"
          stroke="#F43F5E"
          strokeWidth="1.3"
        />
        <path d="M27 9L17 19" stroke="#F43F5E" strokeWidth="1.4" />
        <path d="M10 16L20 26" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
        <path d="M13 23L7 29" stroke="#7F1D1D" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="7" cy="29" r="2.2" fill="#FBBF24" />
      </svg>
    );
  }

  if (visualStyle === 'tank_greatsword') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Broad, heavy obsidian-steel Tank Greatsword blade */}
        <path
          d="M31.5 4.5L26 5.8L12.5 19.3L16.7 23.5L30.2 10L31.5 4.5Z"
          fill="#1E293B"
          stroke="#38BDF8"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Glowing azure fuller core */}
        <path d="M28 8L16.5 19.5" stroke="#7DD3FC" strokeWidth="2.1" strokeLinecap="round" />
        {/* Wide stepped fortress crossguard */}
        <path d="M8.5 15.5L20.5 27.5" stroke="#FBBF24" strokeWidth="3.8" strokeLinecap="round" />
        <circle cx="14.5" cy="21.5" r="2.2" fill="#38BDF8" stroke="#F8FAFC" strokeWidth="0.9" />
        {/* Reinforced heavy hilt & pommel */}
        <path d="M12.2 23.8L6.5 29.5" stroke="#0F172A" strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="6.2" cy="29.8" r="2.5" fill="#FBBF24" stroke="#38BDF8" strokeWidth="0.9" />
      </svg>
    );
  }

  if (visualStyle === 'tank_tower_shield') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M9 5H27V21C27 26.5 22 30 18 31.5C14 30 9 26.5 9 21V5Z"
          fill="#1E293B"
          stroke="#38BDF8"
          strokeWidth="1.8"
        />
        <path d="M18 8V27M12 15H24" stroke="#FBBF24" strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="18" cy="15" r="3" fill="#38BDF8" stroke="#F8FAFC" strokeWidth="1" />
      </svg>
    );
  }

  if (visualStyle === 'mage_staff') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <line x1="9" y1="29" x2="23" y2="13" stroke="#7C3AED" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="25.5" cy="10" r="5" stroke="#FBBF24" strokeWidth="1.6" />
        <polygon points="25.5,6.5 28.2,10 25.5,13.5 22.8,10" fill="#E879F9" stroke="#FAF5FF" strokeWidth="0.8" />
      </svg>
    );
  }

  if (visualStyle === 'gunner_rifle') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        {/* Angled wooden pistol grip & compact buttstock */}
        <path
          d="M6.5 27.5L9.5 18.5H14L12 28.5C11.7 29.4 10.8 30 9.8 29.8L7.4 29.3C6.6 29.1 6.2 28.3 6.5 27.5Z"
          fill="#78350F"
          stroke="#F59E0B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M8 28.6L11.3 29.3" stroke="#FCD34D" strokeWidth="1.6" strokeLinecap="round" />
        {/* Trigger guard & gold trigger */}
        <path
          d="M13 19.5H19.5C19.5 22.4 17.8 23.6 15.6 23.6H12.8"
          stroke="#CBD5E1"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path d="M15.8 19.8C15.5 21 15.8 22 16.5 22.4" stroke="#FBBF24" strokeWidth="1.3" strokeLinecap="round" />
        {/* Rear cocked hammer */}
        <path d="M8.5 14.2L6.8 11.4L9.8 12.2" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Gunmetal receiver & long sleek barrel */}
        <path
          d="M8.5 13.5H31V17.4H21L19.5 19.5H9.5L8.5 13.5Z"
          fill="#475569"
          stroke="#E2E8F0"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Under-barrel stabilizer rod */}
        <line x1="21" y1="18.6" x2="29.5" y2="18.6" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
        {/* Revolving runic gold drum chamber */}
        <rect x="13" y="14.2" width="6.2" height="4.4" rx="1.2" fill="#B45309" stroke="#FCD34D" strokeWidth="1" />
        <circle cx="16.1" cy="16.4" r="1.2" fill="#FEF08A" />
        {/* Top optical iron sight & front blade sight */}
        <path d="M13 13.5V11.3H19.5V13.5" stroke="#94A3B8" strokeWidth="1.2" strokeLinejoin="round" />
        <line x1="12" y1="11.3" x2="20.5" y2="11.3" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M29.2 13.5V11.2" stroke="#FCD34D" strokeWidth="1.4" strokeLinecap="round" />
        {/* Flared gold muzzle & spark */}
        <rect x="30.2" y="12.8" width="2.2" height="5.2" rx="0.6" fill="#F59E0B" stroke="#FEF08A" strokeWidth="0.8" />
        <circle cx="33.5" cy="15.4" r="1.1" fill="#FDE68A" />
      </svg>
    );
  }

  // Default / Sword (Arma 1 / Arma 2)
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path d="M28 6L14 20L16 22L30 8L28 6Z" fill="#CBD5E1" stroke="#F8FAFC" strokeWidth="1.3" />
      <path d="M11 17L19 25" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M13 23L8 28" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
