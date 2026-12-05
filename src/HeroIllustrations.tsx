import {useId} from 'react';

export function VehicleIllustration({ international }: { international: boolean }) {
  const beamId = useId();
  const roadId = useId();
  return (
    <svg className="rivse-hero-art" viewBox="0 0 420 185" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={beamId} x1="215" y1="36" x2="185" y2="152" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5A1F" stopOpacity="0.32"/>
          <stop offset="70%" stopColor="#FF5A1F" stopOpacity="0.06"/>
          <stop offset="100%" stopColor="#FF5A1F" stopOpacity="0"/>
        </linearGradient>
        <linearGradient id={roadId} x1="16" y1="0" x2="404" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3F3F46" stopOpacity="0"/>
          <stop offset="20%" stopColor="#3F3F46" stopOpacity="0.85"/>
          <stop offset="80%" stopColor="#3F3F46" stopOpacity="0.85"/>
          <stop offset="100%" stopColor="#3F3F46" stopOpacity="0"/>
        </linearGradient>
      </defs>
      {international ? (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M75 155V55a12 12 0 0 1 12-12h186a12 12 0 0 1 12 12v100" stroke="#52525B" strokeWidth="1.5"/>
          <path d="M84 153V62h192v91M84 70h192M84 78h192" stroke="#3F3F46" strokeWidth="1.2"/>
          <path d="M113 57h22m32 0h22m32 0h22" stroke="#A1A1AA" strokeWidth="1.8"/>
          <path d="M79 157h202l-10 10H89z" fill="#18181E" stroke="#52525B" strokeWidth="1.3"/>
          <rect x="304" y="65" width="50" height="70" rx="6" fill="#18181E" stroke="#52525B" strokeWidth="1.4"/>
          <rect x="317" y="60" width="24" height="11" rx="3" fill="#121216" stroke="#52525B" strokeWidth="1.2"/>
          <path d="m313 85 3 3 5-6m-8 19 3 3 5-6" stroke="#6EE7B7" strokeWidth="1.2"/>
          <path d="M327 85h17m-17 16h17m-17 16h17" stroke="#71717A" strokeWidth="1.2"/>
          <circle cx="317" cy="117" r="3" fill="#FF5A1F"/>
          <circle cx="317" cy="117" r="7" fill="#FF5A1F" fillOpacity="0.2" className="rivse-hero-pulse"/>
        </g>
      ) : (
        <>
          <g opacity="0.6">
            <rect x="44" y="128" width="20" height="26" rx="2.5" fill="#121216" stroke="#27272A" strokeWidth="1.1"/>
            <line x1="44" y1="136" x2="64" y2="136" stroke="#27272A" strokeWidth="1"/>
            <text x="54" y="147" textAnchor="middle" fill="#71717A" fontFamily="JetBrains Mono, monospace" fontSize="6.8" fontWeight="600">DN1</text>
          </g>
          <line x1="336" y1="22" x2="336" y2="154" stroke="#3F3F46" strokeWidth="1.5"/>
          <line x1="342" y1="26" x2="342" y2="154" stroke="#27272A" strokeWidth="1"/>
          <line x1="154" y1="22" x2="344" y2="22" stroke="#3F3F46" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="312" y1="22" x2="336" y2="46" stroke="#3F3F46" strokeWidth="1.1"/>
          <g transform="translate(204, 18)">
            <rect x="0" y="0" width="22" height="13" rx="2.5" fill="#16161B" stroke="#52525B" strokeWidth="1.2"/>
            <path d="M4 13 L2 19 L14 19 L13 13 Z" fill="#16161B" stroke="#52525B" strokeWidth="1.1"/>
            <circle cx="8" cy="19" r="2.6" fill="#121216" stroke="#FF5A1F" strokeWidth="1.3"/>
            <circle cx="17" cy="6.5" r="1.8" fill="#FF5A1F"/>
          </g>
          <text x="292" y="16" fill="#52525B" fontFamily="JetBrains Mono, monospace" fontSize="7.5">CNAIR</text>
          <polygon points="212,37 132,154 252,154" fill={`url(#${beamId})`}/>
          <line x1="212" y1="37" x2="188" y2="124" stroke="#FF5A1F" strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.65"/>
        </>
      )}
      <g className="rivse-hero-car">
        <path d="M 98 139 L 98 127 C 98 123, 102 119, 107 118 L 123 116 L 142 99 C 148 94, 157 92, 169 92 L 195 92 C 206 92, 215 96, 223 104 L 235 115 L 249 118 C 254 119, 258 123, 258 128 L 258 139 C 258 142, 255 144, 251 144 L 238 144 A 15 15 0 0 0 208 144 L 148 144 A 15 15 0 0 0 118 144 L 104 144 C 100 144, 98 142, 98 139 Z"
              fill="#15151A" stroke="#52525B" strokeWidth="1.4" strokeLinejoin="round"/>
        <path d="M 132 115 L 147 101 C 151 98, 158 97, 167 97 L 192 97 C 201 97, 208 100, 215 107 L 225 115 Z"
              fill="#121216" stroke="#3F3F46" strokeWidth="1.1"/>
        <line x1="175" y1="97" x2="175" y2="115" stroke="#3F3F46" strokeWidth="1"/>
        <circle cx="133" cy="144" r="12.5" fill="#121216" stroke="#52525B" strokeWidth="1.4"/>
        <circle cx="133" cy="144" r="6.5" fill="none" stroke="#3F3F46" strokeWidth="1"/>
        <circle cx="223" cy="144" r="12.5" fill="#121216" stroke="#52525B" strokeWidth="1.4"/>
        <circle cx="223" cy="144" r="6.5" fill="none" stroke="#3F3F46" strokeWidth="1"/>
        <rect x="164" y="126" width="46" height="12" rx="2.5" fill="#121216" stroke="#FF5A1F" strokeWidth="1.1"/>
        <text x="187" y="134.5" textAnchor="middle" fill="#E4E4E7" fontFamily="JetBrains Mono, monospace" fontSize="6.8" fontWeight="600">{international ? 'AB 123' : 'B 123 ABC'}</text>
        <circle cx="187" cy="112" r="10" fill="#FF5A1F" fillOpacity="0.16"/>
        <circle cx="187" cy="112" r="6.5" fill="#16161B" stroke="#FF5A1F" strokeWidth="1.3"/>
        <line x1="187" y1="109.2" x2="187" y2="112.5" stroke="#FF5A1F" strokeWidth="1.4" strokeLinecap="round"/>
        <circle cx="187" cy="114.8" r="0.8" fill="#FF5A1F"/>
      </g>
      <line x1="20" y1="157" x2="400" y2="157" stroke={`url(#${roadId})`} strokeWidth="1.3"/>
      {!international && <line x1="40" y1="168" x2="380" y2="168" stroke="#27272A" strokeWidth="1.3" strokeDasharray="14 24" strokeLinecap="round" className="rivse-hero-road"/>}
    </svg>
  );
}

export function TravelIllustration({ international }: { international: boolean }) {
  const beamId = useId();
  return (
    <svg className="rivse-hero-art" viewBox="0 0 420 185" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={beamId} x1="262" y1="92" x2="188" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5A1F" stopOpacity="0.32"/>
          <stop offset="100%" stopColor="#FF5A1F" stopOpacity="0"/>
        </linearGradient>
      </defs>
      <g opacity="0.65">
        <rect x="62" y="20" width="66" height="20" rx="4" fill="#16161B" stroke="#27272A" strokeWidth="1.1"/>
        <text x="95" y="33" textAnchor="middle" fill="#71717A" fontFamily="JetBrains Mono, monospace" fontSize="7.5" fontWeight="600">{international ? 'GATE B14' : 'POARTA B14'}</text>
      </g>
      <g transform="translate(116, 48) rotate(-7)">
        <rect x="0" y="0" width="96" height="58" rx="6" fill="#15151A" stroke="#3F3F46" strokeWidth="1.2"/>
        <line x1="66" y1="4" x2="66" y2="54" stroke="#27272A" strokeWidth="1" strokeDasharray="2.5 2.5"/>
        <text x="12" y="20" fill="#71717A" fontFamily="JetBrains Mono, monospace" fontSize="7.5" fontWeight="600">OTP → FCO</text>
        <line x1="12" y1="30" x2="52" y2="30" stroke="#27272A" strokeWidth="1.2"/>
        <line x1="12" y1="39" x2="40" y2="39" stroke="#27272A" strokeWidth="1.2"/>
        <path d="M77 24 L85 28 L77 32 L79 28 Z" fill="#52525B"/>
      </g>
      <g transform="translate(154, 42)">
        <rect x="0" y="0" width="76" height="104" rx="7" fill="#16161B" stroke="#52525B" strokeWidth="1.4"/>
        <rect x="7" y="7" width="62" height="90" rx="4" fill="none" stroke="#27272A" strokeWidth="1"/>
        <circle cx="38" cy="40" r="14" fill="none" stroke="#52525B" strokeWidth="1.1"/>
        <ellipse cx="38" cy="40" rx="6.5" ry="14" fill="none" stroke="#3F3F46" strokeWidth="1"/>
        <line x1="24" y1="40" x2="52" y2="40" stroke="#3F3F46" strokeWidth="1"/>
        <rect x="30" y="64" width="16" height="10" rx="2" fill="none" stroke="#52525B" strokeWidth="1"/>
        <circle cx="38" cy="69" r="2.2" fill="none" stroke="#52525B" strokeWidth="1"/>
        <rect x="19" y="81" width="38" height="9" rx="2" fill="#FF5A1F" fillOpacity="0.12" stroke="#FF5A1F" strokeWidth="1"/>
        <text x="38" y="87.8" textAnchor="middle" fill="#FF5A1F" fontFamily="JetBrains Mono, monospace" fontSize="6.2" fontWeight="600">{international ? 'EXPIRED' : 'EXPIRAT'}</text>
      </g>
      <g transform="translate(268, 36)">
        <rect x="0" y="0" width="44" height="118" rx="8" fill="#15151A" stroke="#52525B" strokeWidth="1.4"/>
        <rect x="12" y="10" width="20" height="5" rx="2.5" fill="#FF5A1F"/>
        <circle cx="22" cy="12.5" r="9" fill="#FF5A1F" fillOpacity="0.18"/>
        <rect x="8" y="28" width="28" height="44" rx="4" fill="#121216" stroke="#3F3F46" strokeWidth="1.1"/>
        <line x1="11" y1="50" x2="33" y2="50" stroke="#FF5A1F" strokeWidth="1.5" strokeLinecap="round"/>
        <line x1="-18" y1="92" x2="0" y2="92" stroke="#FF5A1F" strokeWidth="2.5" strokeLinecap="round"/>
      </g>
      <polygon points="274,68 230,52 230,132 274,104" fill={`url(#${beamId})`}/>
      <line x1="48" y1="158" x2="372" y2="158" stroke="#27272A" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  );
}

export function SubscriptionIllustration() {
  return (
    <svg className="rivse-hero-art" viewBox="0 0 420 185" fill="none" aria-hidden="true">
      <circle cx="210" cy="92" r="64" fill="none" stroke="#27272A" strokeWidth="1.1" strokeDasharray="4 4"/>
      <path d="M 152 66 A 64 64 0 0 1 264 60" fill="none" stroke="#3F3F46" strokeWidth="1.3" strokeLinecap="round"/>
      <path d="M 262 54 L 266 61 L 258 62" fill="none" stroke="#3F3F46" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M 268 118 A 64 64 0 0 1 156 124" fill="none" stroke="#3F3F46" strokeWidth="1.3" strokeLinecap="round"/>
      <path d="M 158 130 L 154 123 L 162 122" fill="none" stroke="#3F3F46" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
      <g transform="translate(136, 26)">
        <rect x="0" y="0" width="76" height="132" rx="12" fill="#15151A" stroke="#52525B" strokeWidth="1.4"/>
        <line x1="30" y1="9" x2="46" y2="9" stroke="#3F3F46" strokeWidth="1.5" strokeLinecap="round"/>
        <rect x="6" y="16" width="64" height="106" rx="7" fill="#121216" stroke="#27272A" strokeWidth="1"/>
        <rect x="11" y="26" width="54" height="28" rx="5" fill="#18181E" stroke="#FF5A1F" strokeWidth="1.1"/>
        <circle cx="19" cy="36" r="2.5" fill="#FF5A1F"/>
        <line x1="25" y1="35" x2="56" y2="35" stroke="#E4E4E7" strokeWidth="1.3" strokeLinecap="round"/>
        <line x1="25" y1="43" x2="46" y2="43" stroke="#71717A" strokeWidth="1.1" strokeLinecap="round"/>
        <rect x="11" y="61" width="54" height="18" rx="4" fill="#15151A" stroke="#27272A" strokeWidth="1"/>
        <line x1="17" y1="70" x2="44" y2="70" stroke="#3F3F46" strokeWidth="1.2" strokeLinecap="round"/>

        <rect x="11" y="84" width="54" height="18" rx="4" fill="#15151A" stroke="#27272A" strokeWidth="1"/>
        <line x1="17" y1="93" x2="38" y2="93" stroke="#3F3F46" strokeWidth="1.2" strokeLinecap="round"/>
      </g>
      <g transform="translate(196, 66)">
        <rect x="0" y="0" width="106" height="66" rx="8" fill="#17171D" stroke="#52525B" strokeWidth="1.4"/>
        <rect x="12" y="14" width="14" height="11" rx="2.5" fill="none" stroke="#52525B" strokeWidth="1.1"/>
        <line x1="12" y1="19.5" x2="26" y2="19.5" stroke="#3F3F46" strokeWidth="0.9"/>
        <rect x="52" y="13" width="42" height="13" rx="6.5" fill="#FF5A1F" fillOpacity="0.14" stroke="#FF5A1F" strokeWidth="1"/>
        <text x="73" y="21.8" textAnchor="middle" fill="#FF5A1F" fontFamily="JetBrains Mono, monospace" fontSize="6.2" fontWeight="600">AUTO-PAY</text>
        <text x="12" y="49" fill="#A1A1AA" fontFamily="JetBrains Mono, monospace" fontSize="8" letterSpacing="0.08em">•••• 4829</text>
        <circle cx="90" cy="46" r="7" fill="#FF5A1F" fillOpacity="0.2" className="rivse-hero-pulse"/>
        <circle cx="90" cy="46" r="3.5" fill="#FF5A1F"/>
      </g>
      <line x1="64" y1="164" x2="356" y2="164" stroke="#27272A" strokeWidth="1.1" strokeLinecap="round"/>
    </svg>
  );
}
