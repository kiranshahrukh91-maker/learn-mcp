# Step 00: Readiness check notes
Done when i have passed all the 7 checks and documented them here .
## Tool versions

| Tool | Version |
| --- | --- |
| Node.js | v24.22.3 (updated from v24.12.0, which was below the 24.22.1 minimum) |
| npm | 11.12.1 |
| Git | 2.53.0.windows.1 |
| Wrangler (via npx) | 4.171.0 |

## Results

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Forked and cloned in GitHub Desktop (D:\FDE-102\learn-mcp). Commit, tag `step-00-done` and push: to do | |
| 2. The terminal | Yes. A `$env:` variable lives only in that PowerShell session, so a new window doesn't have it | |
| 3. Reading TypeScript | Yes, on the second try, after a walkthrough of Zod `safeParse`, `res.ok` and `async`/`await` | 13.6 Functions, 14.4 Data models and schemas, 14.8 Async and await |
| 4. HTTP, JSON and APIs | Yes. 200, `application/json; charset=utf-8`, `"default_branch": "main"`, 404 if missing. Needed help finding a field in the JSON body | 14.7 JSON and REST APIs |
| 5. SQL basics | Yes. one row, Karachi Foods with sales 500; `orders.customer_id` is the foreign key | |
| 6. Keeping secrets safe | Yes, after an explanation. `.dev.vars` locally, `wrangler secret put NEON_URL` in production, rotate a leaked key first | 14.7 "Where does the key go?", Field guide F0 and F6 |
| 7. Working with Claude in a Claude project | Yes. Project has the local folder and "never commit or push" instructions. build-mcp-server skill read from `.claude/skills/`: a server Claude and ChatGPT reach over the internet should be a remote streamable-HTTP server. GitHub fork added to the project | |

## Reflection

- What I learned: I learned how to create an MCP server environment setup which is secure, since we added a human in the loop to double check.
- What was hard and how I got past it: The TypeScript part was hard. I was new to TypeScript, so I took time to understand the code line by line with the help of Claude Code, and then I was able to answer the questions.
- What I will learn next on my own: I will learn how Neon and Cloudflare work in this project.
