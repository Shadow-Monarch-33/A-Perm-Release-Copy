# Social UX V1.1

This work is an experience update on top of Social V1, not a new account, friend graph, or messaging system. The clean source checkpoint was `a2c3fcb90d3c88786a3c9be0cb02bf8ec483800a` on `feature/aperm-social-v1`. The implementation is isolated on `feature/aperm-social-ux`.

## Design boundaries

- Make discovery easy to find on Profile, keep social destinations together, and reuse the existing public profile avatar, status bubble, activity calendar, and Solve trend rather than inventing duplicate analytics.
- Short structured events only: incoming follow/friend requests, confirmed follows, and Battle invitations. No text messages, inbox chat, or fake feed.
- A permalink requires a verified social handle in the payload. Social searches, connections, inbox entries and public profiles already have one. Legacy Community/Challenge/Ghost aliases and ordinary Battle participant nicknames do not. Do not guess a profile from a similar display name.
- The privacy system is still authoritative. Hidden profiles do not become discoverable through a recommendation surface. Restricted data is not included in a response merely to hide it later in CSS.
- Invitation decline uses one new recipient-scoped RPC, `social_decline_invite` (migration 12). It revokes the invite rather than only reading it, uses the same pair lock as acceptance, and leaves the room protocol and Auth unchanged. The same migration reuses the authorized People projection for notification actors and sends an opaque recipient-only invalidation when a block is created.
- Account actions remain real Supabase operations. The development-only friend Battle bridge is still confined to the isolated local environment; public builds do not claim otherwise.

Interaction references, not visual templates: [Discord's actionable mobile notifications](https://support.discord.com/hc/en-us/articles/12654190110999-New-Mobile-App-Updates-Layout), [Discord's friend request flow](https://support.discord.com/hc/en-us/articles/218344397-How-do-I-add-friends-on-Discord), and [Strava's dismissible follow menu](https://support.strava.com/en-us/articles/15402163-How-Do-I-Manage-My-Followers-and-Block-Athletes-on-Strava).

## Local verification

Use the disposable Social V1 backend on 56421 and local Battle on 6143, with this frontend on 6152. See [the isolated setup](social-v1.md#local-only-friend-battle-verification); for this pass include migration 12. Screenshot fixtures and all test accounts are synthetic. Existing V1 screenshots in the README show the baseline.

No push, merge, hosted configuration, or deployment.

## Screenshots

| View | Before | After |
| --- | --- | --- |
| Profile, desktop | [V1 dark](screenshots/social-profile-desktop-dark.png) | [V1.1 dark](screenshots/social-ux-profile-desktop-dark.png) · [V1.1 light](screenshots/social-ux-profile-desktop-light.png) |
| Friends, phone | [V1 light](screenshots/social-friends-mobile-light.png) | [V1.1 light](screenshots/social-ux-friends-mobile-light.png) |
| Inbox, phone | Request link led to a different panel | [V1.1 inline request actions](screenshots/social-ux-inbox-mobile-light.png) |

## What changed

- Compact Profile entry buttons, a unified Social workspace, keyboard-searchable people rows, a mobile-friendly public profile, and a chronological inbox with inline actions.
- Shared optimistic relationship state settles against Supabase, rolls back on failure, and uses data-free same-account cross-tab invalidation. Consequential confirmations keep their place across a refresh while restricted profile content is removed and mutations are paused.
- Reused the App/Profile navigation, Supabase privacy layer, avatar and status presentation, activity calendar, trend chart, and native room join. New UI helpers are the optimistic relationship state, shared action controls, relative inbox date grouping, and the scoped Social layouts.
- 416 unit tests, 8 live isolated database/Battle tests, and 32 existing browser regressions passed. TypeScript, worker typecheck, lint, production build and CI release checks passed. A fresh disposable Supabase shadow replay applied all 12 migrations with no drift in the checked schemas.

### Navigation and onboarding follow-up

Social replaces the former Profile tab on desktop and mobile. The account dropdown still opens the original private Profile and its analytics routes. New users choose one handle; the profile starts private, with search visibility opt-in and the full controls still in Privacy.

[Mobile handle setup](screenshots/social-handle-mobile-dark.png). The real-account browser suite verified handle-only onboarding and private defaults. Profile regressions separately verified the actual file chooser, crop, remove, replacement, a second browser seeing each change, legacy public profile links, activity/status controls, and saved analytics routes.
