# findbuddy in Jup

This is the standalone findbuddy application, extracted from PrepWeb. Jup is the repository name; do not rebrand product copy, routes, database objects, storage keys or environment variables unless the user requests it.

- Read the relevant installed guides in `node_modules/next/dist/docs/` before changing Next.js code. This project uses Next.js 16.
- The application keeps `/findbuddy` as its basePath to preserve existing links and the tryalga.app proxy. All product source and migrations live in this repository.
- Preserve the established visual system; avoid unrelated changes and unnecessary dependencies.
- Never commit `.env*` except the empty `.env.example`, `.vercel`, `.data`, credentials, account exports or user data. The GitHub repository is public.
- Never expose server credentials in client components. Preserve server-side role checks and user data isolation.
- The current hosted app shares the existing algₐ Supabase project. Do not change Supabase Auth, remove shared objects or migrate production users as a side effect of a code change.
- Keep the original SQL migration filenames and apply only missing migrations after inspection. Do not rerun ownership/bootstrap migrations blindly.
- Run `npm run build`, `npm run lint`, and `npm test` for meaningful changes. Verify affected user flows; report files changed, behavior, unchanged scope, validation, remaining risks and manual checks.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
