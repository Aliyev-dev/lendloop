"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction } from "@/lib/use-action";
import { ErrorText } from "./ui";

/** Two clicks to delete. Pending requests for the tool are declined. */
export function DeleteToolButton({ toolId }: { toolId: Id<"tools"> }) {
  const remove = useMutation(api.tools.remove);
  const { pending, error, run } = useAction();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button className="btn btn-danger" onClick={() => setConfirming(true)}>
        Delete
      </button>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm">
        Delete this listing? Pending requests will be declined.
      </p>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <button
          className="btn btn-danger"
          disabled={pending}
          onClick={() => run(() => remove({ toolId }))}
        >
          Delete listing
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => setConfirming(false)}
        >
          Keep it
        </button>
      </div>
    </div>
  );
}
