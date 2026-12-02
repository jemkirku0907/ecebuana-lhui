import { Suspense } from "react";
import { ToolsHubClient } from "@/components/ToolsHubClient";

export default function ToolsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-[390px] items-center justify-center bg-[#F4F6F9] text-sm text-slate-500">
          Loading Tools...
        </div>
      }
    >
      <ToolsHubClient />
    </Suspense>
  );
}
