import { Suspense } from "react";

import { TrackerScreen } from "../../../components/screens/tracker";
import { Loading, PageHeader } from "../../../components/ui";

export const metadata = { title: "Tracker" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Outreach tracker"
        lede="Review saved drafts and self-tests. Record founder outcomes separately."
      />
      <Suspense fallback={<Loading label="Reading history" />}>
        <TrackerScreen />
      </Suspense>
    </>
  );
}
