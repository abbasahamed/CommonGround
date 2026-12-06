import { Suspense } from "react";

import { FounderScreen } from "../../../components/screens/founder";
import { Loading } from "../../../components/ui";

export const metadata = { title: "Founder" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <FounderScreen />
    </Suspense>
  );
}
