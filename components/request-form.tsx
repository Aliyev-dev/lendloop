"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { todayUtc } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { ErrorText, Field } from "./ui";

export function RequestForm({
  toolId,
  onDone,
  onCancel,
}: {
  toolId: Id<"tools">;
  onDone: () => void;
  onCancel: () => void;
}) {
  const request = useMutation(api.loans.request);
  const { pending, error, run } = useAction();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (await run(() => request({ toolId, startDate, endDate }))) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From">
          <input
            type="date"
            required
            className="field"
            min={todayUtc()}
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </Field>
        <Field label="Until">
          <input
            type="date"
            required
            className="field"
            min={startDate || todayUtc()}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </Field>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={pending}>
          Send request
        </button>
      </div>
    </form>
  );
}
