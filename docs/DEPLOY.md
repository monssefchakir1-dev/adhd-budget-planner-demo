# Deployment

## Current automated path (verified)

From Cursor after eligible changes:

```bash
~/AI_Projects/scripts/ship.sh . "Describe the change."
```

Runs build → commit → push → `vercel deploy --prod`, preserving production aliases.

## Native GitHub → Vercel (one-time grant required)

Vercel GitHub App currently only sees `adhd-budget-app` and `wedding-planner-app`.

1. Open https://github.com/settings/installations/187117858
2. Add this repository (or All repositories)
3. Save
4. Ask Cursor: Retry Vercel git connect

<!-- git-auto-deploy-check 2026-11-29T17:52Z -->

<!-- git-only-check 2026-11-29T17:57Z -->

<!-- git-only-check 2026-11-29T18:06Z -->

<!-- poll-fix 181406 -->
