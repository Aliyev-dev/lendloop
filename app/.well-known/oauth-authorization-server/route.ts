import {
  authorizationServerMetadataHandler,
  metadataCorsHandler,
} from "@clerk/mcp-tools/next";

// For older MCP clients that look for the sign-in server on this origin.
const handler = authorizationServerMetadataHandler();
const cors = metadataCorsHandler();

export { handler as GET, cors as OPTIONS };
