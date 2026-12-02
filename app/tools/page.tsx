import { Suspense } from "react";
import { ToolsHubClient } from "@/components/ToolsHubClient";
import { AppLockGate } from "@/components/AppLockGate";
export default function ToolsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-[390px] items-center justify-center bg-[#F4F6F9] text-sm text-slate-500">
          Loading Tools...
        </div>
      }
    >
      <AppLockGate>
        <ToolsHubClient />
      </AppLockGate>
    </Suspense>
  );
}
