import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { useAuth } from "./composables/useAuth";
import Profile from "@/components/profile";
import Programs from "@/components/programs";
import { demoSession } from "./supabase";

export default function App() {
  const auth = useAuth();

  const [email, setEmail] = useState("");
  const [page, setPage] = useState("profile");
  const {
    session: authSession,
    loading,
    busy,
    isConfigured,
    sendLink,
    feedback,
  } = auth ?? {};
  const session = demoSession || authSession;
  const canSignIn = isConfigured && typeof sendLink === "function";

  function handleSubmit(event) {
    event.preventDefault();
    if (canSignIn && !busy) sendLink(email.trim());
  }

  if (session)
    return (
      <>
        {demoSession && (
          <FieldDescription role="status" className="p-3 text-center">
            Local demo · changes reset on refresh.{" "}
            <a href="/" className="underline">
              Exit demo
            </a>
          </FieldDescription>
        )}
        <nav
          aria-label="Sections"
          className="mx-auto flex max-w-3xl gap-2 px-6 pt-6"
        >
          {["profile", "programs"].map((name) => (
            <Button
              key={name}
              variant={page === name ? "secondary" : "ghost"}
              aria-pressed={page === name}
              onClick={() => setPage(name)}
            >
              {name === "profile" ? "Profile" : "Programs"}
            </Button>
          ))}
        </nav>
        <div hidden={page !== "profile"}>
          <Profile key={session.user.id} session={session} />
        </div>
        <div hidden={page !== "programs"}>
          <Programs key={session.user.id} session={session} />
        </div>
      </>
    );

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <section className="w-full max-w-sm" aria-labelledby="title">
        <FieldGroup>
          <header className="space-y-2">
            <h1 id="title" className="text-2xl font-semibold tracking-tight">
              Grad Digest
            </h1>
            <FieldDescription>
              Your programs, requirements, and deadlines in one place.
            </FieldDescription>
          </header>
          {loading ? (
            <FieldDescription role="status">
              Loading your session…
            </FieldDescription>
          ) : (
            <form onSubmit={handleSubmit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="email">Email address</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    disabled={busy}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </Field>
                <Button type="submit" disabled={!canSignIn || busy}>
                  {busy ? "Sending link…" : "Email me a sign-in link"}
                </Button>
              </FieldGroup>
            </form>
          )}
          {feedback &&
            (feedback.type === "error" ? (
              <FieldError>{feedback.text}</FieldError>
            ) : (
              <FieldDescription role="status">{feedback.text}</FieldDescription>
            ))}
        </FieldGroup>
      </section>
    </main>
  );
}
