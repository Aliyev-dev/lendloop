"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, type Category } from "@/convex/validators";
import { CategoryIcon } from "@/components/category-icon";
import { DeleteToolButton } from "@/components/delete-tool-button";
import { Dialog } from "@/components/dialog";
import { RequestForm } from "@/components/request-form";
import {
  Availability,
  Empty,
  Loading,
  PageHeader,
  TrustedLender,
} from "@/components/ui";

const GRID = "grid gap-5 md:grid-cols-2";

export function AllToolsView() {
  const [category, setCategory] = useState<Category | "">("");
  const tools = useQuery(api.tools.list, category ? { category } : {});
  const me = useQuery(api.users.me);

  return (
    <>
      <PageHeader
        title="All tools"
        description="Everything your neighbours are willing to lend."
      />
      <div
        role="group"
        aria-label="Filter by category"
        className="mb-8 flex flex-wrap gap-2"
      >
        {(["", ...CATEGORIES] as const).map((name) => (
          <button
            key={name}
            aria-pressed={category === name}
            onClick={() => setCategory(name)}
            className={`min-h-9 cursor-pointer rounded-full border px-4 text-sm font-medium transition-colors ${
              category === name
                ? "border-brand bg-brand text-white"
                : "border-line bg-surface text-muted hover:text-ink"
            }`}
          >
            <span className="inline-block first-letter:uppercase">
              {name || "All"}
            </span>
          </button>
        ))}
      </div>
      {tools === undefined ? (
        <Loading className={GRID} />
      ) : tools.length === 0 ? (
        <Empty title={category ? "Nothing in this category" : "No tools yet"}>
          <Link href="/dashboard/listings" className="text-brand underline">
            Add a tool
          </Link>{" "}
          so neighbours can borrow it.
        </Empty>
      ) : (
        <ul className={GRID}>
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
    <li className="card flex flex-col gap-5">
      <div className="flex items-start gap-4">
        <CategoryIcon category={tool.category} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 text-base leading-snug font-semibold break-words">
              {tool.name}
            </h2>
            <Availability available={tool.available} />
          </div>
          <p className="text-muted text-sm first-letter:uppercase">
            {tool.category}, {tool.condition} condition
          </p>
        </div>
      </div>
      {tool.description && <p className="break-words">{tool.description}</p>}
      <div className="border-line mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <div className="text-sm leading-snug">
          <p>{tool.isMine ? "Your listing" : tool.ownerName}</p>
          {tool.ownerTrusted && <TrustedLender />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && !tool.isMine && (
            <DeleteToolButton toolId={tool._id} toolName={tool.name} />
          )}
          {!tool.isMine && state !== "sent" && (
            <button className="btn btn-primary" onClick={() => setState("form")}>
              Request to borrow
            </button>
          )}
          {state === "sent" && (
            <p role="status" className="text-brand text-sm font-medium">
              Request sent.{" "}
              <Link href="/dashboard/requests" className="underline">
                View my requests
              </Link>
            </p>
          )}
        </div>
      </div>
      {state === "form" && (
        <Dialog title={`Borrow ${tool.name}`} onClose={() => setState("idle")}>
          <RequestForm
            toolId={tool._id}
            onDone={() => setState("sent")}
            onCancel={() => setState("idle")}
          />
        </Dialog>
      )}
    </li>
  );
}
