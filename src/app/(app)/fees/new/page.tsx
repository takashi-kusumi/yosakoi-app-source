import { BackLink, PageTitle } from "@/components/ui";
import { FeeChargeForm } from "@/components/FeeChargeForm";
import { org } from "@/orgs";
import { loadFeeFormData } from "@/lib/feeFormData";

export default async function NewFeePage() {
  const { events, surveys, members } = await loadFeeFormData();
  return (
    <div className="space-y-4">
      <BackLink href="/fees" label="会費の管理" />
      <PageTitle>新しい請求</PageTitle>
      <FeeChargeForm
        events={events}
        surveys={surveys}
        members={members}
        initial={{
          title: "",
          kind: "ANNUAL",
          eventId: "",
          dueDate: "",
          paymentInfo: org.defaultPaymentInfo,
          prices: {},
          partialAdjust: 0,
          lodgingAmount: 0,
          lodgingOptionId: "",
        }}
      />
    </div>
  );
}
