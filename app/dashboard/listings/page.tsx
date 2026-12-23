"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { DeleteToolButton } from "@/components/delete-tool-button";
import { ToolForm } from "@/components/tool-form";
import { Badge, Empty, Loading, PageHeader } from "@/components/ui";

export default function ListingsPage() {
  const tools = useQuery(api.tools.mine);
  const create = useMutation(api.tools.create);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeader title="My listings">
        {!adding && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            Add a tool
          </button>
        )}
      </PageHeader>
      {adding && (
        <section className="card mb-6 max-w-xl">
          <ToolForm
            submitLabel="Add tool"
            onSubmit={create}
            onClose={() => setAdding(false)}
          />
        </section>
      )}
      {tools === undefined ? (
        <Loading />
      ) : tools.length === 0 ? (
        !adding && <Empty>You have not listed any tools yet.</Empty>
      ) : (
        <ul className="space-y-4">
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

  if (editing) {
    return (
      <li className="card max-w-xl">
        <ToolForm
          initial={{ name, category, condition, description }}
          submitLabel="Save changes"
          onSubmit={(values) => update({ toolId, ...values })}
          onClose={() => setEditing(false)}
        />
      </li>
    );
  }
  return (
    <li className="card flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h2 className="font-semibold break-words">
          {name}{" "}
          <Badge tone={tool.available ? "green" : "yellow"}>
            {tool.available ? "Available" : "On loan"}
          </Badge>
        </h2>
        <p className="text-muted text-sm">
          {category}, {condition} condition
        </p>
        {description && <p className="text-sm break-words">{description}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-secondary" onClick={() => setEditing(true)}>
          Edit
        </button>
        <DeleteToolButton toolId={toolId} />
      </div>
    </li>
  );
}
