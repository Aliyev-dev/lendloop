"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, type Category } from "@/convex/validators";
import { DeleteToolButton } from "@/components/delete-tool-button";
import { RequestForm } from "@/components/request-form";
import { Badge, Empty, Field, Loading, PageHeader } from "@/components/ui";

export default function AllToolsPage() {
  const [category, setCategory] = useState<Category | "">("");
  const tools = useQuery(api.tools.list, category ? { category } : {});
  const me = useQuery(api.users.me);

  return (
    <>
      <PageHeader title="All tools">
        <Field label="Category">
          <select
            className="field"
            value={category}
            onChange={(event) => setCategory(event.target.value as Category | "")}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </Field>
      </PageHeader>
      {tools === undefined ? (
        <Loading />
      ) : tools.length === 0 ? (
        <Empty>
          Nothing here yet.{" "}
          <Link href="/dashboard/listings" className="text-brand underline">
            List a tool
          </Link>{" "}
          to get started.
        </Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard key={tool._id} tool={tool} isAdmin={me?.role === "admin"} />
          ))}
        </ul>
      )}
    </>
  );
}

type Tool = FunctionReturnType<typeof api.tools.list>[number];

function ToolCard({ tool, isAdmin }: { tool: Tool; isAdmin: boolean }) {
  const [state, setState] = useState<"idle" | "form" | "sent">("idle");
  return (
    <li className="card flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 font-semibold break-words">{tool.name}</h2>
        <Badge tone={tool.available ? "green" : "yellow"}>
          {tool.available ? "Available" : "On loan"}
        </Badge>
      </div>
      <p className="text-muted text-sm">
        {tool.category}, {tool.condition} condition
      </p>
      {tool.description && (
        <p className="text-sm break-words">{tool.description}</p>
      )}
      <p className="text-sm">
        {tool.isMine ? "Your listing" : `From ${tool.ownerName}`}{" "}
        {tool.ownerTrusted && <Badge tone="yellow">Trusted Lender</Badge>}
      </p>
      <div className="mt-auto space-y-2">
        {!tool.isMine && state === "idle" && (
          <button className="btn btn-primary" onClick={() => setState("form")}>
            Request to borrow
          </button>
        )}
        {state === "form" && (
          <RequestForm
            toolId={tool._id}
            onDone={() => setState("sent")}
            onCancel={() => setState("idle")}
          />
        )}
        {state === "sent" && (
          <p role="status" className="text-brand text-sm font-medium">
            Request sent.{" "}
            <Link href="/dashboard/requests" className="underline">
              See my requests
            </Link>
          </p>
        )}
        {isAdmin && !tool.isMine && <DeleteToolButton toolId={tool._id} />}
      </div>
    </li>
  );
}
