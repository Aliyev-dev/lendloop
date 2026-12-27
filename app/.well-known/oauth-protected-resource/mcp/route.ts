import {
  metadataCorsHandler,
  protectedResourceMetadataHandler,
} from "@clerk/mcp-tools/next";
import { mcpAuthOptions } from "@/lib/mcp";

// Tells an MCP client which server signs users in for /mcp.
const handler = protectedResourceMetadataHandler(mcpAuthOptions);
const cors = metadataCorsHandler();

export { handler as GET, cors as OPTIONS };
