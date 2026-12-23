"use client";

import { useEffect } from "react";
import { MessagePage } from "@/components/message-page";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  return (
    <MessagePage
      title="This page could not load"
      text="Your data is safe. Check your connection and try again."
    >
      <button className="btn btn-primary" onClick={() => retry()}>
        Try again
      </button>
    </MessagePage>
  );
}
