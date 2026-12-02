"use client";

import { apiUrl } from "@/lib/basePath";

export function LhuiLogoMark({ size = 36 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/95 p-0.5 ring-1 ring-slate-200/80 shadow-xs"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={apiUrl("/brand/elhui-logo.png")}
        alt="eLhui logo"
        width={size}
        height={size}
        className="h-full w-full object-contain"
      />
    </span>
  );
}
