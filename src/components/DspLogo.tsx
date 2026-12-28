import React from 'react';

interface DspLogoProps {
  size?: number;
  className?: string;
}

export const DspLogo: React.FC<DspLogoProps> = ({ size = 48, className = '' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      className={className}
      aria-label="DSP Construction Logo"
    >
      <defs>
        <linearGradient id="dspLogoBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="dspLogoAccent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="28" fill="url(#dspLogoBg)" />
      <rect
        x="8"
        y="8"
        width="112"
        height="112"
        rx="20"
        fill="none"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="2"
      />
      <path
        d="M32 42 L64 25 L96 42"
        fill="none"
        stroke="url(#dspLogoAccent)"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="64"
        y="79"
        textAnchor="middle"
        fontFamily="Inter, system-ui, Arial, sans-serif"
        fontWeight="900"
        fontSize="42"
        letterSpacing="-1"
        fill="#FFFFFF"
      >
        DSP
      </text>
      <rect x="28" y="88" width="72" height="5.5" rx="2.75" fill="url(#dspLogoAccent)" />
      <text
        x="64"
        y="105"
        textAnchor="middle"
        fontFamily="Inter, system-ui, Arial, sans-serif"
        fontWeight="700"
        fontSize="8.5"
        letterSpacing="1.8"
        fill="#DBEAFE"
      >
        CONSTRUCTION
      </text>
    </svg>
  );
};
