import { demoSession } from "../supabase";

export const programFields = [
  { name: "programme_name", label: "Program or scholarship name" },
  {
    name: "website",
    label: "Admissions URL",
    type: "url",
    pattern: "https?://.+",
    placeholder: "https://example.edu/admissions",
  },
];

let demoPrograms = [];

export async function programRequest(
  token,
  { method = "GET", id, body, signal } = {},
) {
  if (
    import.meta.env.DEV &&
    demoSession &&
    token === demoSession.access_token
  ) {
    const now = new Date().toISOString();
    if (method === "POST") {
      const program = {
        ...body,
        id: crypto.randomUUID(),
        user_id: demoSession.user.id,
        requirements: null,
        sources: [],
        last_scraped_at: null,
        apply_opt_in: false,
        created_at: now,
        updated_at: now,
      };
      demoPrograms = [program, ...demoPrograms];
      return structuredClone(program);
    }
    if (method === "PATCH") {
      const program = demoPrograms.find((row) => row.id === id);
      if (!program) throw new Error("Program not found.");
      program.apply_opt_in = body.apply_opt_in;
      program.updated_at = now;
      return structuredClone(program);
    }
    return structuredClone(demoPrograms);
  }

  const response = await fetch(
    `/api/programs${id ? `/${encodeURIComponent(id)}` : ""}`,
    {
      method,
      signal,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
  );
  if (!response.ok)
    throw new Error("Could not load or save programs. Please try again.");
  return response.json();
}
