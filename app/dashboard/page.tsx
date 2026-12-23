import type { Metadata } from "next";
import { AllToolsView } from "./view";

export const metadata: Metadata = { title: "All tools" };

export default function Page() {
  return <AllToolsView />;
}
