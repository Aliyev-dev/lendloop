"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { CategoryIcon } from "./category-icon";
import { Empty, Loading } from "./ui";

const GRID = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";

export function PublicTools() {
  const tools = useQuery(api.tools.listPublic);
  if (tools === undefined) return <Loading className={GRID} />;
  if (tools.length === 0) {
    return (
      <Empty title="No tools yet">
        Tools appear here as soon as a neighbour lists one.
      </Empty>
    );
  }
  return (
    <ul className={GRID}>
      {tools.map((tool) => (
        <li key={tool._id} className="card flex items-center gap-4">
          <CategoryIcon category={tool.category} />
          <div className="min-w-0">
            <p className="font-semibold break-words">{tool.name}</p>
            <p className="text-muted text-sm first-letter:uppercase">
              {tool.category}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
