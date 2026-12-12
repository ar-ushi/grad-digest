import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { programFields, programRequest } from "@/lib/programs";

export default function Programs({ session }) {
  const [programs, setPrograms] = useState([]);
  const [draft, setDraft] = useState({ programme_name: "", website: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const token = session.access_token;

  useEffect(() => {
    const controller = new AbortController();

    async function loadPrograms() {
      setLoading(true);
      setError("");
      try {
        const rows = await programRequest(token, { signal: controller.signal });
        controller.signal.throwIfAborted();
        setPrograms(rows);
      } catch (error) {
        if (controller.signal.aborted) return;
        setError(error.message);
      }
      setLoading(false);
    }

    loadPrograms();
    return () => controller.abort();
  }, [token, retry]);

  async function addProgram(event) {
    event.preventDefault();
    const body = Object.fromEntries(
      programFields.map(({ name }) => [name, draft[name].trim()]),
    );
    if (!body.programme_name) {
      setError("Enter a program or scholarship name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const program = await programRequest(token, { method: "POST", body });
      setPrograms((current) => [program, ...current]);
      setDraft({ programme_name: "", website: "" });
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleDigests(program) {
    setBusy(true);
    setError("");
    try {
      const saved = await programRequest(token, {
        method: "PATCH",
        id: program.id,
        body: { apply_opt_in: !program.apply_opt_in },
      });
      setPrograms((current) =>
        current.map((row) => (row.id === saved.id ? saved : row)),
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6">
      <h1 className="text-2xl font-semibold">Programs & scholarships</h1>
      <form onSubmit={addProgram}>
        <FieldSet disabled={busy || loading}>
          {programFields.map(({ name, label, ...attributes }) => (
            <Field key={name}>
              <FieldLabel htmlFor={`program-${name}`}>{label}</FieldLabel>
              <Input
                {...attributes}
                id={`program-${name}`}
                required
                value={draft[name]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    [name]: event.target.value,
                  }))
                }
              />
            </Field>
          ))}
          <Button type="submit">Add program</Button>
        </FieldSet>
      </form>
      {error && <FieldError>{error}</FieldError>}
      <FieldGroup role="region" aria-label="Saved programs">
        <header className="flex items-center justify-between">
          <h2>Your programs ({programs.length})</h2>
          <Button
            variant="outline"
            disabled={busy || loading}
            onClick={() => setRetry((value) => value + 1)}
          >
            Refresh
          </Button>
        </header>
        {loading || busy ? (
          <FieldDescription role="status">
            {loading ? "Loading programs…" : "Saving…"}
          </FieldDescription>
        ) : !error && programs.length === 0 ? (
          <FieldDescription>No programs yet.</FieldDescription>
        ) : null}
        {programs.map((program) => (
          <article key={program.id} className="space-y-3">
            <h3>{program.programme_name}</h3>
            <FieldDescription className="break-all">
              <a
                href={
                  /^https?:\/\//i.test(program.website)
                    ? program.website
                    : undefined
                }
                target="_blank"
                rel="noreferrer"
              >
                {program.website}
              </a>
            </FieldDescription>
            <FieldDescription className="whitespace-pre-wrap">
              {program.requirements || "Requirements haven’t been scraped yet."}
            </FieldDescription>
            {program.last_scraped_at && (
              <FieldDescription>
                Last scraped:{" "}
                {new Date(program.last_scraped_at).toLocaleDateString()}
              </FieldDescription>
            )}
            <Button
              type="button"
              variant={program.apply_opt_in ? "secondary" : "outline"}
              aria-pressed={program.apply_opt_in}
              aria-label={`Include ${program.programme_name} in digests`}
              disabled={busy || loading}
              onClick={() => toggleDigests(program)}
            >
              {program.apply_opt_in
                ? "Included in digests"
                : "Include in digests"}
            </Button>
          </article>
        ))}
      </FieldGroup>
    </main>
  );
}
