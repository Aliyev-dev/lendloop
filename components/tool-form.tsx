"use client";

import { useState } from "react";
import {
  CATEGORIES,
  CONDITIONS,
  type Category,
  type Condition,
} from "@/convex/validators";
import { sentenceCase } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { ErrorText, Field } from "./ui";

export type ToolValues = {
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

const BLANK: ToolValues = {
  name: "",
  category: CATEGORIES[0],
  condition: "good",
  description: "",
};

export function ToolForm({
  initial = BLANK,
  submitLabel,
  onSubmit,
  onClose,
}: {
  initial?: ToolValues;
  submitLabel: string;
  onSubmit: (values: ToolValues) => Promise<unknown>;
  onClose: () => void;
}) {
  const [values, setValues] = useState(initial);
  const { pending, error, run } = useAction();
  const set = (change: Partial<ToolValues>) =>
    setValues((current) => ({ ...current, ...change }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (await run(() => onSubmit(values))) onClose();
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Name">
        <input
          className="field"
          required
          minLength={2}
          maxLength={80}
          value={values.name}
          onChange={(event) => set({ name: event.target.value })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category">
          <select
            className="field"
            value={values.category}
            onChange={(event) =>
              set({ category: event.target.value as Category })
            }
          >
            {CATEGORIES.map((name) => (
              <option key={name} value={name}>
                {sentenceCase(name)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Condition">
          <select
            className="field"
            value={values.condition}
            onChange={(event) =>
              set({ condition: event.target.value as Condition })
            }
          >
            {CONDITIONS.map((name) => (
              <option key={name} value={name}>
                {sentenceCase(name)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Description (optional)">
        <textarea
          className="field"
          rows={3}
          maxLength={500}
          value={values.description}
          onChange={(event) => set({ description: event.target.value })}
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-3">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={pending}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
