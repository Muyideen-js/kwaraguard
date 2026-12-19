# Build log: agent mistakes and corrections

For the "building with AI agents" disclosure. Built with Claude Code from a written brief. Add your own corrections as you go.

## 12 December 2026

| What the agent got wrong | How it was caught | Correction |
| --- | --- | --- |
| Matched place names to the wrong towns. "Taiwo" landed in Offa, "Post Office" in Irepodun, and "Ajase Ipo" at a sawmill in Ilorin. | Reading the lookup output line by line | Ilorin areas must land in an Ilorin LGA, and each town must land in its own LGA. Anything else is rejected, and a test checks every pin. |
| Used simplified LGA outlines to decide which LGA a place is in. | Places near a border were assigned differently with the full outlines | Switched to the full outlines. |
| Assumed the Anthropic key on the machine worked because it was set. | The first real run returned "401 invalid x-api-key" | The server now tests the key at start, and the app says "Offline rules" when Claude is not in use. |
| Planned to load keys in a way that let an old system key override the project's `.env`. | Noticed while fixing the rejected key | `.env` now wins. |
| Reused one style name for two things, which turned the resident's message bubble dark. | Screenshot | Renamed one of them. |
| Printed the word "false" under every row of the report list. | Screenshot | Empty parts are now removed before drawing. |
| A style meant for small icons also shrank the map's LGA outlines to nothing. | Screenshot | The style no longer applies to the map. |
| Missed a common Yoruba spelling of "this morning" in the offline rules. | Testing the follow-up question | Added the spelling. |
| Reports from the same area sat on exactly the same point, so the map zoomed in too far to separate them. | Sending two reports from Offa Garage | Each new pin is placed slightly apart. |

## Changes from the brief

- **Whisper was replaced.** OpenAI is shutting down `whisper-1` in February 2027. The app uses Spitch first, which supports Yoruba, then OpenAI's newer `gpt-transcribe`, then the browser.
- **The resident confirms before sending.** The brief did not ask for this. It stops a misheard report from reaching officers.
- **The `frontend-design` skill was not available**, so the design was done without it.

## 18 Dec: user experience rebuilt around the K-SMART POLICE proposal (§12 demo flow)

- Resident: receipt with the report number after sending, a "My reports" tab with a five-step progress tracker, and update messages in the chat when officers act. Privacy line added to the greeting. The tracker uses `/api/track`, which leaves out officers' notes and the AI lines.
- Officer desk: queue with status tabs (New, In review, Verified, Done), urgent flags, and a case panel with review and response statuses, AI summary marked "check against the resident's words", the resident's own words with the English translation, "Possibly related" leads (same type nearby or same place, within two weeks, labelled as leads and not findings), notes, and an activity log.
- Server: `POST /api/verify` replaced by `POST /api/act`. Each report now has `review`, `response`, `unit` and `log`. Old saves are upgraded when loaded.
- Agent mistakes caught in browser tests: "null" printed in a tab label, a status pill that took the chat button's `.go` style, an icon hidden by an overly broad selector, and the chat not scrolling to new updates.

## 18 Dec: visual rebrand to green and white

- Indigo replaced by Kwara green (#0a6b3c) on white, with a gold line under the header and gold for focus and progress. The adire pattern, app icon and LGA outlines are recoloured to match. The user asked for colours "like Ilorin Innovation Hub"; only the colour idea was used, not the hub's logo or name.

## 19 Dec: motion layer

- Added animation throughout: screen cross-fades with a sliding nav highlight (View Transitions API), staggered entrances for panels, agent steps, case sections and map pins, a shimmering gold header rule, a "breathing" mic button, pulsing urgent flags, a flash on a report whose status changes, and the report number revealing on the receipt. All of it is switched off when the device asks for reduced motion.

## 19 Dec: interface rebuilt from scratch

- The user asked for a whole new structure, not a reskin. The WhatsApp-style phone, the cloth pattern and the two-screen layout are gone. Now there is a sidebar app with five pages: Report (voice button with a live sound ring, the AI pipeline drawn beside it, result cards), Track (reference number lookup and a progress stepper), Overview (headline numbers, reports-per-day, by-type and busiest-LGA charts, each with a table view, and a live activity feed), Case board (Kanban columns New, In review, Verified, Done; drag a card to change its status; cards glide between columns), and Map (full-page map with a floating panel). One case drawer serves every officer page.
- Server and AI chain unchanged. New front-end modules: data, case, board, mapview, overview, report, track, strings. chat.js and dashboard.js removed.
- Agent mistakes caught in browser tests: a stat tile's class name clashed with the sidebar brand style, the activity feed left a gap in the chart grid, a long type name was cut off, the tracking card's icon was blanked by an over-broad selector, and the phone map framed Kwara behind its own bottom panel.

## 19 Dec: square corners and a restyle guided by a design skill

- The user asked for no rounded corners and for a design guide found online. The guide used is Anthropic's `frontend-design` SKILL.md (github.com/anthropics/skills, skills/frontend-design). Every corner is now square.
- Following the skill: the font is now Archivo (open licence, served locally) with a wide cut for headings. Small all-caps labels, "A · B · C" strings, the confetti burst and the looping idle animations were removed. Motion now runs only on actions and page changes.
- One bold element: the case drawer's rubber stamp (Received, In review, Verified, Assigned, Closed, Not confirmed), which thumps when the status changes. The resident's receipt is a ticket stub with the report number in gold.
- Agent mistake caught in screenshots: the stamp covered the "Live" tag in the case drawer.
