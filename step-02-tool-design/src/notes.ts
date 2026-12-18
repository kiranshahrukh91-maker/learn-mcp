import { z } from "zod";

// Everything that reads or writes notes is in this file, so the tools never
// deal with KV keys themselves.

// A fixed list of tags, so the model can't invent "follow-up", "followup" and
// "to follow up" for the same thing.
const TAGS = ["call", "meeting", "follow_up", "order", "general"] as const;
// The error text says which values are allowed, so the model can retry
// instead of guessing again.
export const noteTag = z.enum(TAGS, { error: `tag must be one of: ${TAGS.join(", ")}.` });

export const noteSummary = z.object({
  id: z.string(),
  title: z.string(),
  tag: noteTag,
  createdAt: z.string(),
});

export const note = noteSummary.extend({ body: z.string() });

export type NoteSummary = z.infer<typeof noteSummary>;
export type Note = z.infer<typeof note>;
export type NewNote = Pick<Note, "title" | "body" | "tag">;

const KEY_PREFIX = "note:";

function keyFor(id: string): string {
  return `${KEY_PREFIX}${id}`;
}

export async function createNote(kv: KVNamespace, input: NewNote): Promise<Note> {
  const created: Note = {
    id: `note_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    createdAt: new Date().toISOString(),
    ...input,
  };
  const { body: _body, ...summary } = created;
  // KV returns metadata when it lists keys, so listing never has to read each
  // note in full. Metadata is limited to 1,024 bytes, so it leaves out the body.
  await kv.put(keyFor(created.id), JSON.stringify(created), { metadata: summary });
  return created;
}

export async function getNote(kv: KVNamespace, id: string): Promise<Note | null> {
  const stored = await kv.get(keyFor(id), "json");
  return stored === null ? null : note.parse(stored);
}

// Newest first. KV sorts by key, not by date, so this reads every summary and
// sorts here. That is fine for a small set of notes; real data moves to
// Postgres in step 5.
export async function listNotes(
  kv: KVNamespace,
  tag?: NoteSummary["tag"],
): Promise<NoteSummary[]> {
  const summaries: NoteSummary[] = [];
  let cursor: string | undefined;
  do {
    const page = await kv.list({ prefix: KEY_PREFIX, cursor });
    for (const key of page.keys) {
      const summary = noteSummary.parse(key.metadata);
      if (tag === undefined || summary.tag === tag) summaries.push(summary);
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor !== undefined);
  return summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteNote(kv: KVNamespace, id: string): Promise<void> {
  await kv.delete(keyFor(id));
}
