# Bad tool vs good tool: saving a note

The same job, saving a customer note, designed two ways. The bad version is in `src/bad-tools.ts`, which the server never loads. The good version is `create_note` in `src/tools.ts`.

The model never reads the code. It only sees what is in the left column of the table below, so that is where the difference is made.

| | Bad: `handle` | Good: `create_note` |
| --- | --- | --- |
| Name | `handle`: handles what, and how? | `create_note`: a verb and a noun in the user's own words |
| Description | None | What it does, what it returns, when to use it, and that it can't change an existing note |
| Input | One string, `data`, with no limits or description | `title` (1 to 120 characters), `body` (1 to 5,000) and `tag` (one of five values), each described with an example |
| Annotations | None, so hosts must assume the worst | Not read-only, not destructive, not safe to repeat, no outside access |
| Result | `"ok"` | A short sentence with the new ID, plus the saved note as structured data |
| Errors | Throws `bad input` | Says what was wrong and how to fix the call |

## Why the good version gets called correctly more often

1. **It gets found.** Some clients, claude.ai among them, search tool names and descriptions for the user's words and show the model only the matches. "Note down that Ali wants a price list" matches "note" and "save" in `create_note`, and matches nothing in `handle`, so the bad tool may never be offered at all.
2. **It gets chosen for the right reason.** With no description, the model has to guess what `handle` does. It might call it to read notes, to delete one, or for something that has nothing to do with notes.
3. **The arguments come out right.** A single `data` string can hold anything: just a title, a whole JSON object, or a 50,000-character paste. Separate, limited and described fields tell the model exactly what to send, and the tag list stops it from inventing `followup`, `follow-up` and `to follow up` for the same thing.
4. **The host can protect the user.** Without annotations, ChatGPT treats the tool as a write action and asks for confirmation every time, and neither client can tell an add from a delete. The good tool says it adds data but destroys nothing.
5. **The next step works.** `"ok"` gives the model no ID, so it can't show, check or delete the note it just made. `create_note` returns the ID and the saved note.
6. **Mistakes get fixed instead of repeated.** "bad input" gives the model nothing to act on, so it tries the same call again or gives up. "title can be at most 120 characters. Shorten it and put the details in body." tells it how to fix the call.

## How to see the difference for yourself

To watch it happen, temporarily register `handle` instead of `create_note`, ask Claude to "note down that Ali at Karachi Foods wants a price list on Friday", and compare the call it makes with the good version's. Change it back afterwards, and don't deploy the bad tool.
