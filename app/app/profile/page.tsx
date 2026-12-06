import { Suspense } from "react";

import { ProfileScreen } from "../../../components/screens/profile";
import { Loading } from "../../../components/ui";

export const metadata = { title: "Profile" };

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Loading profile" />}>
      <ProfileScreen />
    </Suspense>
  );
}
