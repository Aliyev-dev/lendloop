import type { Metadata } from "next";
import { IncomingView } from "./view";

export const metadata: Metadata = { title: "Incoming requests" };

export default function Page() {
  return <IncomingView />;
}
