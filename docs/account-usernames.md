# Account usernames

A new password signup collects username, display name, email, password, and confirmation. Supabase still verifies email and issues sessions. Users can log in with their current username or email; the existing Google and GitHub controls still depend on their configured providers.

Usernames use 3–24 ASCII letters, digits or underscores. Account usernames are unique and resolved case-insensitively, but retain their chosen spelling on Profile and Social. In Account → Profile, owners can save capitalization-only changes whenever they want. The database enforces a rolling seven-day limit for other changes. Existing Social handles are backfilled without inventing a past rename. Existing accounts without a handle can claim one. Retired Social URLs continue to resolve to their original owner, subject to the existing privacy rules, but are not login aliases.

A private username reservation does not create a public profile, expose email, or opt the user into search. The username password function resolves the current username on the server and uses the ordinary Supabase password grant. No front-end email resolver or privileged key was added. Never log request bodies or session tokens.

Apply `20261205000013_account_usernames.sql` before serving the `username-password` Edge Function. Run the username and existing Social checks against the disposable database. This pass did not migrate the original A Perm local accounts stack, copy provider credentials, or deploy a hosted function. The original 6122 OAuth setup remains separate from the 6152 test preview.
