import { Suspense } from "react";

import { StudioScreen } from "../../../components/screens/studio";
import { Loading } from "../../../components/ui";

export const metadata = { title: "Studio" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <StudioScreen />
    </Suspense>
  );
}
