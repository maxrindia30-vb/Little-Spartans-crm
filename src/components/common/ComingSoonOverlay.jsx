import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function ComingSoonOverlay({
  description = 'The module is under development and will be available soon.',
}) {
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 md:left-[260px] z-20 flex items-center justify-center p-4 sm:p-6 bg-white/45"
      style={{ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
    >
      <div
        className="w-full max-w-md mx-auto text-center px-6 py-8 sm:px-8 sm:py-10 rounded-3xl bg-white/80 border border-white/90 shadow-[0_20px_50px_rgba(23,43,80,0.10)]"
        style={{ backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      >
        {/* Cute smiling yellow star illustration */}
        <div className="relative inline-flex items-center justify-center mb-5">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#FFF4E8] to-white border border-[#F4510B]/15 shadow-[0_10px_28px_rgba(244,81,11,0.12)] flex items-center justify-center">
            <svg
              viewBox="0 0 64 64"
              className="w-12 h-12 drop-shadow-xs"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M32 6L39.2 21.4L56 23.6L43.6 35.3L46.8 52L32 43.9L17.2 52L20.4 35.3L8 23.6L24.8 21.4L32 6Z"
                fill="#FACC15"
                stroke="#EAB308"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="26.5" cy="29.5" r="2.2" fill="#172B50" />
              <circle cx="37.5" cy="29.5" r="2.2" fill="#172B50" />
              <path
                d="M27.5 34.5C28.8 36.7 35.2 36.7 36.5 34.5"
                stroke="#172B50"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="absolute -top-2 -left-3 w-2.5 h-1 rounded-full bg-[#F4510B]/75 rotate-45" />
          <span className="absolute top-3 -left-5 w-3 h-1 rounded-full bg-[#F4510B]/60 -rotate-12" />
          <span className="absolute -top-2 -right-3 w-2.5 h-1 rounded-full bg-[#F4510B]/75 -rotate-45" />
          <span className="absolute top-3 -right-5 w-3 h-1 rounded-full bg-[#F4510B]/60 rotate-12" />
        </div>

        <h2 className="text-3xl sm:text-4xl font-black text-[#172B50] tracking-tight mb-2.5">
          Coming Soon
        </h2>

        <p className="text-sm sm:text-[15px] font-medium text-[#172B50]/70 leading-relaxed max-w-xs sm:max-w-sm mx-auto mb-6">
          {description}
        </p>

        <div className="flex items-center justify-center gap-3">
          <span className="h-[1px] w-10 bg-[#F4510B]/30" />
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F4510B]/45 animate-pulse" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#F4510B] shadow-2xs" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#F4510B]/45 animate-pulse" />
          </div>
          <span className="h-[1px] w-10 bg-[#F4510B]/30" />
        </div>
      </div>
    </div>,
    document.body
  );
}
