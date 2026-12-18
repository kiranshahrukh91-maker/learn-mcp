import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createNote, deleteNote, getNote, listNotes, note, noteSummary, noteTag } from "./notes";

// One Zod schema per input. Each gives the TypeScript type, the runtime check,
// and the JSON Schema the model reads when it fills in a tool's arguments.

// Custom error messages: the MCP library sends the schema's message to the
// model when an argument is rejected, so each one says how to fix the call.

const noteId = z
  .string()
  .regex(/^note_[0-9a-f]{12}$/, {
    error:
      'id must look like "note_3f9a1c2b4d5e". Use list_notes to find a note\'s ID; don\'t guess or use its title.',
  })
  .describe('The note\'s ID from list_notes or create_note, for example "note_3f9a1c2b4d5e".');

const listNotesInput = z.object({
  tag: noteTag.optional().describe("Only return notes with this tag. Leave it out for all notes."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50, { error: "limit can be at most 50. Use offset to see more notes." })
    .default(20)
    .describe("The most notes to return, from 1 to 50."),
  offset: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe("How many notes to skip, to reach older ones. Use 20 to see notes 21 onward."),
});

const getNoteInput = z.object({ id: noteId });

const createNoteInput = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "title can't be empty. Give a short title naming the customer and the subject." })
    .max(120, { error: "title can be at most 120 characters. Shorten it and put the details in body." })
    .describe(
      'A short title naming the customer and the subject, for example "Karachi Foods: price list".',
    ),
  body: z
    .string()
    .trim()
    .min(1, { error: "body can't be empty. Put the text of the note in body." })
    .max(5000, { error: "body can be at most 5,000 characters. Split a longer note into two." })
    .describe("The full text of the note, with any names, dates and next steps the user gave."),
  tag: noteTag
    .default("general")
    .describe(
      "What the note is mainly about: a call, a meeting, a follow_up that is still to do, or an order. Use general for anything else.",
    ),
});

const deleteNoteInput = z.object({ id: noteId });

// Output schemas: the promised shape of each tool's structured result. The
// text summary is for people; the structured result is for the model and,
// from step 9, for widgets, so neither has to pick a sentence apart.

const listNotesOutput = z.object({
  notes: z.array(noteSummary).describe("The notes on this page, newest first, without their text."),
  total: z.number().int().describe("How many notes match, across all pages."),
  nextOffset: z
    .number()
    .int()
    .optional()
    .describe("Pass this as offset to see the next, older page. Missing on the last page."),
});

const createNoteOutput = z.object({
  note: note.describe("The note as it was saved, with its new ID."),
});

const deleteNoteOutput = z.object({
  deletedId: z.string().describe("The ID of the note that was deleted."),
  title: z.string().describe("The title of the note that was deleted."),
});

// A clear "this note doesn't exist" error, with the next step to take.
function noteNotFound(id: string): CallToolResult {
  return {
    isError: true,
    content: [
      {
        type: "text",
        text: `There is no note with the ID ${id}. It may have been deleted, or the ID may be wrong. Use list_notes to find the right ID, then try again.`,
      },
    ],
  };
}

// Runs a tool's work and turns a storage failure (KV down or too busy) into a
// short error the model can act on. The details go to the Worker's logs, not
// to the model, so no internal information leaks into the chat.
async function withStorage(
  tool: string,
  work: () => Promise<CallToolResult>,
): Promise<CallToolResult> {
  try {
    return await work();
  } catch (error) {
    console.error(`${tool} failed`, error);
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: "The notes store didn't respond, so this may not have finished. Wait a moment, check with list_notes whether the note was saved or deleted, then try again. If it keeps failing, tell the user the notes are unavailable right now.",
        },
      ],
    };
  }
}

export function registerTools(server: McpServer, kv: KVNamespace): void {
  server.registerTool(
    "list_notes",
    {
      title: "List notes",
      description:
        "List or find saved customer account notes, newest first. Returns each note's ID, title, tag and date, not its full text. Use this to see what notes exist or to find a note's ID; use get_note to read one in full.",
      inputSchema: listNotesInput,
      outputSchema: listNotesOutput,
      // Only reads: hosts may run it without asking the user first.
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ tag, limit, offset }) =>
      withStorage("list_notes", async () => {
        const all = await listNotes(kv, tag);
        const shown = all.slice(offset, offset + limit);
        const lines = shown.map(
          (note) => `- ${note.id} | ${note.title} | ${note.tag} | ${note.createdAt}`,
        );
        const heading = `Showing ${shown.length} of ${all.length} notes.`;
        const next = offset + shown.length;
        return {
          content: [{ type: "text", text: [heading, ...lines].join("\n") }],
          structuredContent: {
            notes: shown,
            total: all.length,
            ...(next < all.length && { nextOffset: next }),
          },
        };
      }),
  );

  server.registerTool(
    "get_note",
    {
      title: "Read a note",
      description:
        "Read one saved customer account note in full, by its ID. Returns the title, text, tag and date. Use this when the user wants the details of a note; if you only know the customer or subject, use list_notes to find the ID.",
      inputSchema: getNoteInput,
      outputSchema: note,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ id }) =>
      withStorage("get_note", async () => {
        const note = await getNote(kv, id);
        if (note === null) return noteNotFound(id);
        return {
          content: [
            { type: "text", text: `${note.title} (${note.tag}, ${note.createdAt})\n\n${note.body}` },
          ],
          structuredContent: note,
        };
      }),
  );

  server.registerTool(
    "create_note",
    {
      title: "Save a new note",
      description:
        "Create and save a new customer account note, such as a call, a meeting or a follow-up. Returns the new note's ID. Use this when the user asks to note, save, write down or remember something about a customer. It always adds a new note and can't change an existing one.",
      inputSchema: createNoteInput,
      outputSchema: createNoteOutput,
      // Changes data, so not read-only. Not destructive either: it only adds a
      // note and never overwrites one. Calling it twice makes two notes, so it
      // isn't idempotent (safe to repeat).
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (input) =>
      withStorage("create_note", async () => {
        const note = await createNote(kv, input);
        return {
          content: [{ type: "text", text: `Saved "${note.title}" as ${note.id}.` }],
          structuredContent: { note },
        };
      }),
  );

  server.registerTool(
    "delete_note",
    {
      title: "Delete a note",
      description:
        "Permanently delete one saved customer account note, by its ID. A deleted note can't be recovered. Use this only when the user asks to delete or remove a note; if you don't have the ID, use list_notes to find it.",
      inputSchema: deleteNoteInput,
      outputSchema: deleteNoteOutput,
      // Destroys data that can't be recovered: hosts should ask the user first.
      // Deleting the same note again changes nothing more, so it is idempotent.
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ id }) =>
      withStorage("delete_note", async () => {
        const note = await getNote(kv, id);
        if (note === null) return noteNotFound(id);
        await deleteNote(kv, id);
        return {
          content: [{ type: "text", text: `Deleted "${note.title}" (${id}).` }],
          structuredContent: { deletedId: id, title: note.title },
        };
      }),
  );
}
