import { Suspense } from "react";

import {
  DiscoverHeader,
  DiscoverScreen,
} from "../../../components/screens/discover";
import { Loading } from "../../../components/ui";

export const metadata = { title: "Discover" };

export default function Page() {
  return (
    <>
      <DiscoverHeader />
      <Suspense fallback={<Loading label="Loading directory" />}>
        <DiscoverScreen />
      </Suspense>
    </>
  );
}
