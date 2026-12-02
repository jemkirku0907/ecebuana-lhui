import { Suspense } from "react";
import { CustomerPwaClient } from "@/components/CustomerPwaClient";
import { AppLockGate } from "@/components/AppLockGate";
export default function AppPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-[390px] items-center justify-center bg-[#F4F6F9] text-sm text-slate-500">
          Loading Lhui...
        </div>
      }
    >
      <AppLockGate>
        <CustomerPwaClient />
      </AppLockGate>
    </Suspense>
  );
}
