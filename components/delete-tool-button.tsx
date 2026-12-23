"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction } from "@/lib/use-action";
import { Dialog } from "./dialog";
import { ErrorText } from "./ui";

export function DeleteToolButton({
  toolId,
  toolName,
}: {
  toolId: Id<"tools">;
  toolName: string;
}) {
  const remove = useMutation(api.tools.remove);
  const { pending, error, run } = useAction();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <button className="btn btn-secondary" onClick={() => setConfirming(true)}>
        Delete
      </button>
      {confirming && (
        <Dialog
          title={`Delete ${toolName}?`}
          onClose={() => setConfirming(false)}
        >
          <div className="space-y-6">
            <p className="text-muted">
              The listing is removed for everyone and pending requests are
              declined. You cannot undo this.
            </p>
            <ErrorText>{error}</ErrorText>
            <div className="flex justify-end gap-3">
              <button
                className="btn btn-secondary"
                onClick={() => setConfirming(false)}
              >
                Keep listing
              </button>
              <button
                className="btn btn-primary"
                disabled={pending}
                onClick={() => run(() => remove({ toolId }))}
              >
                Delete listing
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
