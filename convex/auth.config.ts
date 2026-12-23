import type { AuthConfig } from "convex/server";

// Clerk issues the JWT, Convex verifies it. The issuer URL comes from the
// "convex" JWT template in the Clerk dashboard.
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
