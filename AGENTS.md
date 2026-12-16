# A Perm repository rules

- Keep privileged keys and service credentials on the server only. Treat all `VITE_*` values as public. Do not commit environment files, tokens, or test-user credentials.
- Every account-data route and database function must check identity and permission on the server. Use restrictive grants and owner-bound row-level security. An intentional public projection must allowlist fields and preserve blocks and privacy choices.
- Validate inputs and bound request size, usage, and expensive work before processing. Do not log passwords, codes, session tokens, or private user content.
- Changes to auth, sync, Social visibility, or deletion need positive and negative regressions with synthetic accounts. Preserve guest data boundaries and never use real users for tests.
- Use reviewed migrations, and run the release gate before shipping. Keep local, staging, and production separate. Never reset a linked database or deploy without explicit authorization.
