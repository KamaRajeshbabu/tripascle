# Engineering Rules

1. Inspect current files and deployment state before editing.
2. Preserve TRIPASCLE brand, routes, working features and existing data.
3. Use Hatchable conventions: static files in public/, routes in api/ and pages/, database access through the Hatchable SDK and parameterized SQL.
4. Do not assume npm package imports, npm install, build tooling, TypeScript transpilation, bundlers, native modules or Node filesystem writes are available.
5. Every routed handler declares explicit access and accepted methods. Admin and scheduler routes remain edge-gated.
6. Never trust frontend visibility or client-supplied roles as authorization.
7. Validate request types, limits, lengths and enumerated values server-side.
8. Never concatenate user input into SQL. Never expose stack traces or secrets to clients.
9. Avoid logging PII, message bodies, tokens or credentials.
10. Render untrusted text through textContent or safe text nodes, never innerHTML.
11. Keep personal data and backup objects private. Signed download links must be short-lived and issued behind admin authorization.
12. Keep marketing consent separate and optional; preserve privacy notice version evidence.
13. Do not create customer authentication or RLS without a defined customer/tenant model.
14. Treat backups as unverified until an isolated restore drill passes.
15. Keep content visible if scripts fail; animations are progressive enhancement and honor reduced motion.
16. Use semantic HTML, associated labels, accessible names, keyboard interaction, visible focus and responsive layouts.
17. Before deployment, run dry_run_deploy. After deployment, test anonymous pages and changed APIs, inspect response headers, logs and scheduler status.
18. Do not run destructive database changes, purge real data, change public visibility or modify external services without explicit authorization.
19. Documentation distinguishes implemented, tested, inspected and blocked requirements.
