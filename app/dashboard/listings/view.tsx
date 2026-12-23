"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CategoryIcon } from "@/components/category-icon";
import { DeleteToolButton } from "@/components/delete-tool-button";
import { Dialog } from "@/components/dialog";
import { ToolForm } from "@/components/tool-form";
import { Availability, Empty, Loading, PageHeader } from "@/components/ui";

export function ListingsView() {
  const tools = useQuery(api.tools.mine);
  const create = useMutation(api.tools.create);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeader
        title="My listings"
        description="The tools you lend to your neighbours."
      >
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          Add a tool
        </button>
      </PageHeader>
      {adding && (
        <Dialog title="Add a tool" onClose={() => setAdding(false)}>
          <ToolForm
            submitLabel="Add tool"
            onSubmit={create}
            onClose={() => setAdding(false)}
          />
        </Dialog>
      )}
      {tools === undefined ? (
        <Loading />
      ) : tools.length === 0 ? (
        <Empty title="No listings yet">
          Add a tool you rarely use and let someone nearby borrow it.
        </Empty>
      ) : (
        <ul className="space-y-5">
          {tools.map((tool) => (
            <ListingCard key={tool._id} tool={tool} />
          ))}
        </ul>
      )}
    </>
  );
}

type Listing = FunctionReturnType<typeof api.tools.mine>[number];

function ListingCard({ tool }: { tool: Listing }) {
  const update = useMutation(api.tools.update);
  const [editing, setEditing] = useState(false);
  const { _id: toolId, name, category, condition, description } = tool;

  return (
    <li className="card flex flex-wrap items-start justify-between gap-5">
      <div className="flex min-w-0 flex-1 basis-72 items-start gap-4">
        <CategoryIcon category={category} />
        <div className="min-w-0 flex-1 sm:flex-none">
          <div className="flex items-start justify-between gap-3 sm:justify-start">
            <h2 className="min-w-0 text-base leading-snug font-semibold break-words">
              {name}
            </h2>
            <Availability available={tool.available} />
          </div>
          <p className="text-muted text-sm first-letter:uppercase">
            {category}, {condition} condition
          </p>
          {description && <p className="mt-3 break-words">{description}</p>}
        </div>
      </div>
      <div className="flex gap-2">
        <button className="btn btn-secondary" onClick={() => setEditing(true)}>
          Edit
        </button>
        <DeleteToolButton toolId={toolId} toolName={name} />
      </div>
      {editing && (
        <Dialog title={`Edit ${name}`} onClose={() => setEditing(false)}>
          <ToolForm
            initial={{ name, category, condition, description }}
            submitLabel="Save changes"
            onSubmit={(values) => update({ toolId, ...values })}
            onClose={() => setEditing(false)}
          />
        </Dialog>
      )}
    </li>
  );
}
