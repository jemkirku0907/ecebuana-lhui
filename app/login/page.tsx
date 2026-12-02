import { Suspense } from "react";
import { LoginClient } from "@/components/LoginClient";
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-[390px] items-center justify-center bg-[#F4F6F9] text-sm text-slate-500">
          Loading Lhui...
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
