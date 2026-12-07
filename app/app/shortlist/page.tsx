import { Suspense } from "react";

import { ShortlistScreen } from "../../../components/screens/shortlist";
import { Loading, PageHeader } from "../../../components/ui";

export const metadata = { title: "Shortlist" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Shortlist"
        lede="Founders you saved for focused review and outreach."
      />
      <Suspense fallback={<Loading label="Loading shortlist" />}>
        <ShortlistScreen />
      </Suspense>
    </>
  );
}
