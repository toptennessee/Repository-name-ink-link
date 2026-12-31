# Ink Link read-only MCP pilot: security boundary candidate

This is an isolated tool core, not a deployed MCP server or a working OAuth flow. Run `node --test mcp-pilot/read-only.test.mjs` for two synthetic owners. No production configuration or data modifications. No write methods, new storage buckets, or application runtime changes.

**Blocking gate:** Supabase OAuth scopes regulate OIDC information, not general database API access. A normal authenticated artist token can independently invoke existing artist writes and read client request data. Limiting MCP tool names cannot constrain that token. See https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication and https://supabase.com/docs/guides/auth/oauth-server/token-security.

The role, audience and scope checked here are proposed contract values, not claims Supabase currently issues for Ink Link. Do not configure/deploy a handler using normal Studio credentials or a service role. Before any transport deployment:
- In an isolated project, establish actual restricted role or equivalent scoped token broker; ensure the bearer token cannot use existing REST, storage, or RPC write paths or read client records directly. Test all grants including public/security-definer functions; ordinary Studio tokens must retain current permissions.
- Use documented OAuth discovery, PKCE, resource binding, signature/expiry/session validation and consent; test token revocation and wrong client/resource. Keep a user-scoped restricted connection, not an admin key.
- Connect the official MCP transport/SDK only after those checks; test Pilot Ash and Pilot Prism through real OAuth tokens and real queries. The fixture tests here do not prove DB RLS, token issuance, revocation or MCP interoperability.
- Keep private staging and write tools disabled pending successful real read-only QA. No sensitive client data, payments, approvals, or consent in this slice.
