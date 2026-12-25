<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Design system

Before any UI change, read `docs/design/DESIGN_SYSTEM.md`. It overrides your own taste and any outside reference (21st.dev, other sites): take structure and behaviour from those, never their colours, fonts, radii, shadows or motion.

- The landing page is **Stage**; every other page is **Sheet**. Do not bring Stage styles into Sheet.
- Use the tokens in `app/design-system.css` and the components listed in §7. Add no new rules to `app/globals.css`.
- After the change run `npm run check:design`. Fix what it reports. Do not run `--accept-new` or add `design-ok` to get past it unless the user agrees.
