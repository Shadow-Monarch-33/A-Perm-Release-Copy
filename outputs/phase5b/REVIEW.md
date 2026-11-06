What this change does: Adds physical Execution as a third Practice mode. Each checked algorithm variant has its own saved attempts, corrections and statistics; existing solve and memory-practice records stay separate.

Looks good. Ship, with final test execution recorded in VERIFICATION.md.

Reviewed in the main agent to avoid repeated independent reviews: case-detail target → verified family loader → exact setup/stage validation → scoped input hook → transactional record → per-variant statistics/edit/delete → saved snapshot recovery. Expected load is one person's local practice history, not a multi-user service.

Review corrections: retain retryable drafts when navigating modes; keep Recognition/Recall mounted when paused; reject inspection-penalty fields from Execution; validate snapshot metadata before enabling timing; dismiss penalty controls only after a successful edit; release library viewers on entering Practice while preserving their established paused return-to-Timer behavior; restore timer focus after pointer-driven dialog closure; gate timing on the currently selected, prepared variant. Focused tests check changed notation under the same stable ID and retained records after a case disappears.

Not checked: physical completion, physical phones/Safari, huge-history performance, or a second simulator. Cross-tab views refresh rather than live-sync. No unrelated Vite change was committed.
