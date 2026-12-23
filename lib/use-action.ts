"use client";

import { useState } from "react";
import { ConvexError } from "convex/values";

/**
 * Runs a mutation and tracks pending and error state. Only ConvexError text is
 * written for users, so anything else becomes a generic message.
 */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setPending(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(
        caught instanceof ConvexError
          ? String(caught.data)
          : "Something went wrong. Please try again.",
      );
      return false;
    } finally {
      setPending(false);
    }
  }

  return { pending, error, run };
}
