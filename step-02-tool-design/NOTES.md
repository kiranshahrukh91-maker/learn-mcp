# Step 02 notes: Designing Good Tools

Live server: https://learn-mcp-step-02.kiranshahrukh91.workers.dev/mcp
Route: Semester edition (plus study on my own)
Hours: total 5

## What I built and how to run it

I built four notes tools in an MCP server which is deployed on Cloudflare, in which I used KV because it is one shared store that every copy of the Worker can read, and every new request can go to another worker, so if we keep notes in memory then they will be destroyed when the worker goes into an idle state.

Run these from inside `step-02-tool-design/`:

- `npm install` (the first time only)
- `npm run dev` starts the server on this computer
- `npm run typecheck` checks the types
- `npm test` runs the 10 tests
- `npm run deploy` puts it online

## My decisions

I made a few choices, like list_notes should return IDs and titles only, otherwise the context size will make the fetching slow in order to fetch the whole notes.

## Tool selection test

| Prompt | Right tool | Claude | ChatGPT |
| --- | --- | --- | --- |
| 1. Write down Ali's price list request | `create_note` | Yes | Yes, asked permission first |
| 2. Remember Lahore Mart's order | `create_note` | Yes | Yes |
| 3. What have I saved so far? | `list_notes` | Yes | Yes, found all 4 notes |
| 4. What did Ali want, and by when? | `list_notes`, then `get_note` | Yes | Yes, tested with a new note about Sara at Multan Traders, after naming the connector |
| 5. Remove the Lahore Mart note | `delete_note` | Yes, asked before deleting | Yes, asked permission before deleting |

Good and bad design compared: `tool-design-comparison.md`

## Practice

Practice: 1 C, 2 A, 3 A, 4 D, 5 A, 6 B, 7 D, 8 A, 9 A, 10 D, 11 D, 12 D, 13 D, 14 C, 15 D

## Reflection

- What I learned: I learned about KV storage. This was a new concept for me.
- What was hard, and how I got past it: ChatGPT was answering without using my tool, until I tested it with a new note.
- What I will learn next on my own: I will experiment with KV with a few tweaks.
