import { Suspense } from "react";
import { CustomerPwaClient } from "@/components/CustomerPwaClient";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-[390px] items-center justify-center bg-[#F2F2F7] text-sm text-[#636366]">
          Loading eCebuana × Lhui...
        </div>
      }
    >
      <CustomerPwaClient />
    </Suspense>
  );
}
