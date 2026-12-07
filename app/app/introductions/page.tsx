import { Suspense } from "react";

import { IntroductionsScreen } from "../../../components/screens/introductions";
import { Loading, PageHeader } from "../../../components/ui";

export const metadata = { title: "Introductions" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Introductions"
        lede="Saved drafts, revisions, and approval readiness in this browser."
      />
      <Suspense fallback={<Loading label="Loading introductions" />}>
        <IntroductionsScreen />
      </Suspense>
    </>
  );
}
