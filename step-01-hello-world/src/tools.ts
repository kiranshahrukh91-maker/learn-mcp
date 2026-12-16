import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// One Zod schema per input and output. Each gives the TypeScript type, the
// runtime check, and the JSON Schema the model reads when it picks a tool.

const greetInput = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .describe('The name of the person to greet, for example "Kiran".'),
});

const greetOutput = z.object({
  greeting: z.string().describe("The greeting, ready to show to the user."),
});

const getTimeInput = z.object({
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .optional()
    .describe(
      'An IANA time zone name such as "Asia/Karachi" or "Europe/London". Leave it out to get UTC.',
    ),
});

const getTimeOutput = z.object({
  timezone: z.string().describe("The IANA time zone the time is given in."),
  localTime: z.string().describe("The date and time in that zone, written out for people."),
  iso: z.string().describe("The same moment in ISO 8601 format, in UTC."),
});

// True when the runtime knows this IANA zone name.
function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function registerTools(server: McpServer): void {
  server.registerTool(
    "greet",
    {
      title: "Greet someone",
      description:
        "Say a friendly hello to a person by name. Use this when the user asks you to greet or welcome someone.",
      inputSchema: greetInput,
      outputSchema: greetOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ name }) => {
      const greeting = `Hello, ${name}! Welcome to Stockroom.`;
      return {
        content: [{ type: "text", text: greeting }],
        structuredContent: { greeting },
      };
    },
  );

  server.registerTool(
    "get_time",
    {
      title: "Get the current time",
      description:
        "Get the current date and time in UTC or in a given IANA time zone. Use this when the user asks what time or date it is, here or in another city or country.",
      inputSchema: getTimeInput,
      outputSchema: getTimeOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ timezone }) => {
      const zone = timezone ?? "UTC";
      // A clear, recoverable error: the model can read it and retry with a valid name.
      if (!isValidTimeZone(zone)) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `"${zone}" is not a known IANA time zone. Try a name like "Asia/Karachi" or "Europe/London".`,
            },
          ],
        };
      }
      const now = new Date();
      const localTime = new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        dateStyle: "full",
        timeStyle: "long",
      }).format(now);
      return {
        content: [{ type: "text", text: `In ${zone} it is ${localTime}.` }],
        structuredContent: { timezone: zone, localTime, iso: now.toISOString() },
      };
    },
  );
}
