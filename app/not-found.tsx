import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/message-page";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <MessagePage
      title="Page not found"
      text="This address does not match any page. Check the link, or start again from the home page."
    >
      <Link href="/" className="btn btn-primary">
        Go to the home page
      </Link>
    </MessagePage>
  );
}
