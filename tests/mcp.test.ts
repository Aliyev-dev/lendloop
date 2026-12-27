import {
  clerkInstrumentHandler,
  McpTokenVerificationError,
  toClerkAuthInfo,
} from "@clerk/mcp-tools/next";
import { createMcpHandler } from "mcp-handler";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { signedHeaders } from "../convex/lib/signing";
import { registerLendLoopTools } from "../lib/mcp-tools";
import { day, requestLoan, setup, type Setup } from "./helpers";

const MCP_SECRET = "mcp-secret-for-unit-tests-only";
const N8N_SECRET = "n8n-secret-for-unit-tests-only";
const URL = "https://lendloop.test/mcp";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.stubEnv("MCP_BRIDGE_SECRET", MCP_SECRET);
  vi.stubEnv("N8N_WEBHOOK_SECRET", N8N_SECRET);
  vi.stubEnv("CLERK_JWT_ISSUER_DOMAIN", "https://convex.test");
  vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "https://demo.convex.cloud");
  vi.stubEnv("NEXT_PUBLIC_CONVEX_SITE_URL", undefined);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * The real MCP handler, tools, signing and Convex code. Only Clerk's token check
 * is replaced: here the token "user:Boris" stands for a verified user Boris.
 */
function connect(s: Setup) {
  vi.stubGlobal("fetch", (input: string, init: RequestInit) => {
    const url = new globalThis.URL(input);
    expect(url.origin).toBe("https://demo.convex.site");
    return s.t.fetch(url.pathname, init);
  });
  const handler = clerkInstrumentHandler(
    createMcpHandler(registerLendLoopTools),
    {
      resourceUrl: URL,
      requiredScopes: ["profile"],
      reporting: false,
      verifyToken: async (token) => {
        if (!token.startsWith("user:")) {
          throw new McpTokenVerificationError("token-invalid", "bad token");
        }
        const userId = token.slice(5);
        return toClerkAuthInfo(
          {
            isAuthenticated: true,
            tokenType: "oauth_token",
            id: "oat_test",
            subject: userId,
            userId,
            clientId: "client_test",
            scopes: ["profile"],
            getToken: async () => token,
          },
          token,
        );
      },
    },
  );
  const send = (method: string, params: object, token?: string) =>
    handler(
      new Request(URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "mcp-protocol-version": "2025-11-25",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      }),
    );
  const read = async (response: Response) => {
    const text = await response.text();
    const data = text.split("\n").find((line) => line.startsWith("data:"));
    return JSON.parse(data ? data.slice(5) : text);
  };
  return {
    send,
    read,
    call: async (user: string, name: string, args: object = {}) =>
      (
        await read(
          await send("tools/call", { name, arguments: args }, `user:${user}`),
        )
      ).result,
  };
}

describe("MCP connector", () => {
  test("lists three tools and none that approve, edit or administer", async () => {
    const mcp = connect(await setup());
    const { result } = await mcp.read(await mcp.send("tools/list", {}));
    expect(result.tools.map((tool: { name: string }) => tool.name)).toEqual([
      "search_tools",
      "request_tool",
      "my_requests",
    ]);
  });

  test("a call without a valid token gets the 401 that starts sign-in", async () => {
    const mcp = connect(await setup());
    const params = { name: "my_requests", arguments: {} };
    for (const token of [undefined, "stolen"]) {
      const response = await mcp.send("tools/call", params, token);
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toContain(
        "oauth-protected-resource",
      );
    }
  });

  test("search, ask to borrow, then see the request", async () => {
    const s = await setup();
    const mcp = connect(s);
    const found = await mcp.call("Boris", "search_tools", { text: "DRILL 18v" });
    expect(found.structuredContent).toMatchObject({
      total: 1,
      tools: [{ toolId: s.toolId, ownerName: "Lena", available: true }],
    });

    const asked = await mcp.call("Boris", "request_tool", {
      toolId: found.structuredContent.tools[0].toolId,
      startDate: day(1),
      endDate: day(2),
    });
    expect(asked.structuredContent.status).toBe("pending");

    const mine = await mcp.call("Boris", "my_requests");
    expect(mine.structuredContent).toMatchObject({
      total: 1,
      requests: [{ toolName: "Cordless drill", status: "pending" }],
    });
    // The owner sees it on the website, exactly like a request made there.
    expect(await s.lender.query(api.loans.incoming, {})).toHaveLength(1);
  });

  test("never shows another user's requests or any email", async () => {
    const s = await setup();
    await requestLoan(s);
    const mcp = connect(s);
    const other = await mcp.call("Sam", "my_requests");
    expect(other.structuredContent).toEqual({ total: 0, requests: [] });
    const found = await mcp.call("Sam", "search_tools", { availableOnly: false });
    expect(JSON.stringify(found)).not.toContain("@");
  });

  test("filters by category and availability", async () => {
    const s = await setup();
    const loanId = await requestLoan(s);
    await s.lender.mutation(api.loans.approve, { loanId });
    const mcp = connect(s);
    const total = async (args: object) =>
      (await mcp.call("Sam", "search_tools", args)).structuredContent.total;
    expect(await total({})).toBe(0);
    expect(await total({ availableOnly: false })).toBe(1);
    expect(await total({ availableOnly: false, category: "garden" })).toBe(0);
  });

  test("the website's borrowing rules also apply here", async () => {
    const s = await setup();
    const mcp = connect(s);
    const ask = async (user: string, args: object) => {
      const result = await mcp.call(user, "request_tool", {
        toolId: s.toolId,
        startDate: day(1),
        endDate: day(2),
        ...args,
      });
      expect(result.isError).toBe(true);
      return result.content[0].text;
    };
    expect(await ask("Lena", {})).toMatch(/your own tool/);
    expect(await ask("Boris", { startDate: day(-1) })).toMatch(/past/);
    expect(await ask("Boris", { startDate: "2030-02-30" })).toMatch(/valid dates/);
    expect(await ask("Boris", { toolId: "made-up" })).toMatch(/not found/);
    expect(await ask("Nobody", {})).toMatch(/Sign in once/);
    expect(await s.lender.query(api.loans.incoming, {})).toHaveLength(0);
  });

  test("hides internal errors from the assistant", async () => {
    const mcp = connect(await setup());
    vi.stubEnv("MCP_BRIDGE_SECRET", "");
    const result = await mcp.call("Boris", "my_requests");
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/not available right now/);
  });
});

describe("the Convex side of the bridge", () => {
  test("rejects unsigned calls and the n8n secret", async () => {
    const s = await setup();
    const body = JSON.stringify({ userId: "Boris", action: "my_requests" });
    const post = async (headers: Record<string, string>) =>
      (await s.t.fetch("/mcp-bridge", { method: "POST", headers, body })).status;
    expect(await post({})).toBe(401);
    expect(await post(await signedHeaders(N8N_SECRET, body))).toBe(401);
    expect(await post(await signedHeaders(MCP_SECRET, body))).toBe(200);
  });

  test("rejects unknown actions and incomplete bodies", async () => {
    const s = await setup();
    for (const value of [
      { userId: "Boris", action: "approve" },
      { userId: "Boris", action: "request_tool" },
      { action: "my_requests" },
      [],
    ]) {
      const body = JSON.stringify(value);
      const response = await s.t.fetch("/mcp-bridge", {
        method: "POST",
        headers: await signedHeaders(MCP_SECRET, body),
        body,
      });
      expect(response.status).toBe(400);
    }
  });
});
