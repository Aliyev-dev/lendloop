"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { CategoryIcon } from "./category-icon";
import { Empty, Loading } from "./ui";

export function PublicTools() {
  const tools = useQuery(api.tools.listPublic);
  if (tools === undefined) return <Loading />;
  if (tools.length === 0) {
    return <Empty title="No tools yet">Sign in and list the first one.</Empty>;
  }
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
