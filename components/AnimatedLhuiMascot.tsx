"use client";

import { apiUrl } from "@/lib/basePath";

interface AnimatedLhuiMascotProps {
  message?: string;
  size?: "hero" | "chat";
}

export function AnimatedLhuiMascot({
  message = "Kumusta!",
  size = "hero",
}: AnimatedLhuiMascotProps) {
  const isChat = size === "chat";

  return (
    <div
      className={`relative flex items-center justify-center select-none ${
        isChat ? "h-[168px] w-[200px]" : "mb-2 h-[220px] w-[240px]"
      }`}
    >
      {/* Soft ambient mist glow behind mascot */}
      <div
        className={`pointer-events-none absolute rounded-full bg-[#0b3d75]/[0.07] blur-2xl ${
          isChat ? "h-32 w-32" : "h-44 w-44"
        }`}
      />

      {/* Animated "Kumusta!" speech cloud */}
      <div
        className={`animate-lhui-cloud pointer-events-none absolute z-20 ${
          isChat ? "left-0 top-1" : "left-1 top-3"
        }`}
      >
        <div
          className={`relative rounded-2xl border border-[#c7d4e3] bg-white font-bold tracking-tight text-[#0b3d75] shadow-[0_6px_16px_-4px_rgba(11,61,117,0.18)] ${
            isChat ? "px-3 py-1 text-[11px]" : "px-3.5 py-1.5 text-[12px]"
          }`}
        >
          <span>{message}</span>
          {/* Speech tail pointing toward eagle */}
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 right-4 h-3 w-3 rotate-45 border-b border-r border-[#c7d4e3] bg-white"
          />
        </div>
      </div>

      {/* Breathing / bobbing eagle mascot with synchronized 3s wink overlay */}
      <div
        className={`animate-lhui-bob relative ${
          isChat ? "h-[158px] w-[150px]" : "h-[212px] w-[202px]"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={apiUrl("/mascot/lhui-mascot.png")}
          alt="Lhui eagle mascot waving Kumusta"
          className="h-full w-full object-contain drop-shadow-[0_14px_22px_rgba(11,61,117,0.15)]"
        />

        {/* Resolution-independent SVG eyelid overlay aligned to the 823x862 mascot PNG */}
        <svg
          viewBox="0 0 823 862"
          aria-hidden="true"
          className="animate-lhui-wink pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Warm cream feather patch covering the viewer's right eye during the wink */}
          <ellipse
            cx="577"
            cy="211"
            rx="38"
            ry="44"
            fill="#FBF1DE"
            transform="rotate(-8 577 211)"
          />
          {/* Happy curved wink lash */}
          <path
            d="M 547 214 Q 577 190 607 208"
            fill="none"
            stroke="#3A2112"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Subtle lower cheek smile highlight */}
          <path
            d="M 556 232 Q 579 224 600 229"
            fill="none"
            stroke="#E9CFAF"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}
