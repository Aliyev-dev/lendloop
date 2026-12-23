import type { AuthConfig } from "convex/server";

// Clerk issues the JWT, Convex verifies it. The issuer is the Frontend API URL
// that Clerk shows after its Convex integration is activated.
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
