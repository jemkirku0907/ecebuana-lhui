import { Suspense } from "react";
import { NfcCardClient } from "@/components/NfcCardClient";

export function generateStaticParams() {
  return [{ cardId: "24K-8841" }];
}

export default async function CardPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;

  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-[390px] items-center justify-center bg-[#F2F2F7] text-sm text-[#636366]">
          Loading 24K Card...
        </div>
      }
    >
      <NfcCardClient cardId={cardId.toUpperCase()} />
    </Suspense>
  );
}
