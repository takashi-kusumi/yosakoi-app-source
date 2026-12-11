import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { feeCharges } from "@/db/schema";
import { BackLink, PageTitle } from "@/components/ui";
import { FeeChargeForm } from "@/components/FeeChargeForm";
import { loadFeeFormData } from "@/lib/feeFormData";

export default async function EditFeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [c] = await db.select().from(feeCharges).where(eq(feeCharges.id, id)).limit(1);
  if (!c) notFound();
  const { events, surveys } = await loadFeeFormData();
  return (
    <div className="space-y-4">
      <BackLink href={`/fees/${id}`} label={c.title} />
      <PageTitle>請求を直す</PageTitle>
      <FeeChargeForm
        chargeId={id}
        events={events}
        surveys={surveys}
        initial={{
          title: c.title,
          kind: c.kind,
          eventId: c.eventId ?? "",
          dueDate: c.dueDate ?? "",
          paymentInfo: c.paymentInfo ?? "",
          prices: c.prices,
          partialAdjust: c.partialAdjust,
          lodgingAmount: c.lodgingAmount,
          lodgingOptionId: c.lodgingOptionId ?? "",
        }}
      />
    </div>
  );
}
