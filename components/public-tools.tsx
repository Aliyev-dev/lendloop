"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Empty, Loading } from "./ui";

export function PublicTools() {
  const tools = useQuery(api.tools.listPublic);
  if (tools === undefined) return <Loading />;
  if (tools.length === 0) {
    return <Empty>No tools yet. Sign in and list the first one.</Empty>;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => (
        <li key={tool._id} className="card">
          <p className="font-semibold break-words">{tool.name}</p>
          <p className="text-muted text-sm">{tool.category}</p>
        </li>
      ))}
    </ul>
  );
}
