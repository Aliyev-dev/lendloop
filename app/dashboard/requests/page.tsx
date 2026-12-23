import type { Metadata } from "next";
import { RequestsView } from "./view";

export const metadata: Metadata = { title: "My requests" };

export default function Page() {
  return <RequestsView />;
}
