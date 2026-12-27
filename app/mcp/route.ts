import { clerkInstrumentHandler } from "@clerk/mcp-tools/next";
import { createMcpHandler } from "mcp-handler";
import { mcpAuthOptions } from "@/lib/mcp";
import { INSTRUCTIONS, registerLendLoopTools } from "@/lib/mcp-tools";

const handler = createMcpHandler(registerLendLoopTools, {
  serverInfo: { name: "lendloop", version: "1.0.0" },
  instructions: INSTRUCTIONS,
});

// Verifies the OAuth token before any tool runs.
const authed = clerkInstrumentHandler(handler, mcpAuthOptions);

export { authed as GET, authed as POST, authed as DELETE };
