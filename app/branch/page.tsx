import { Suspense } from "react";
import { BranchConsoleClient } from "@/components/BranchConsoleClient";

export default function BranchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-[1290px] items-center justify-center bg-[#F2F2F7] text-sm text-[#636366]">
          Loading Cebuana Branch Staff Console...
        </div>
      }
    >
      <BranchConsoleClient />
    </Suspense>
  );
}
