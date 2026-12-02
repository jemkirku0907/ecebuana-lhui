"use client";

import { MPIN_LENGTH } from "@/lib/auth";

interface MpinPadProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  shaking?: boolean;
  deleteLabel?: string;
}

/** 4-dot MPIN indicator + numeric keypad (also accepts the keyboard). */
export function MpinPad({
  value,
  onChange,
  disabled = false,
  shaking = false,
  deleteLabel = "Delete",
}: MpinPadProps) {
  const press = (digit: string) => {
    if (disabled || value.length >= MPIN_LENGTH) return;
    onChange(value + digit);
  };
  const remove = () => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  const keyClass =
    "flex h-[60px] w-[60px] items-center justify-center rounded-full border border-[#E5E5EA] bg-white text-[22px] font-medium text-[#1C1C1E] transition active:bg-[#E5E5EA] disabled:opacity-40 tabular-nums";

  return (
    <div
      className="flex flex-col items-center outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === "Backspace") remove();
      }}
    >
      <div
        className={`flex items-center gap-5 ${shaking ? "animate-pin-shake" : ""}`}
        aria-label={`${value.length} of ${MPIN_LENGTH} digits entered`}
        role="status"
      >
        {Array.from({ length: MPIN_LENGTH }, (_, idx) => (
          <span
            key={idx}
            className={`h-[14px] w-[14px] rounded-full border-[1.5px] transition-all ${
              idx < value.length
                ? "scale-105 border-[#0B3D75] bg-[#0B3D75]"
                : "border-[#8E8E93] bg-transparent"
            }`}
          />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-3 gap-x-[22px] gap-y-[12px]">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={disabled}
            onClick={() => press(digit)}
            className={keyClass}
          >
            {digit}
          </button>
        ))}
        <div className="h-[60px] w-[60px]" />
        <button
          type="button"
          disabled={disabled}
          onClick={() => press("0")}
          className={keyClass}
        >
          0
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={remove}
          className="flex h-[60px] w-[60px] items-center justify-center rounded-full text-[13px] font-medium text-[#636366] active:opacity-60 disabled:opacity-40"
        >
          {deleteLabel}
        </button>
      </div>
    </div>
  );
}
