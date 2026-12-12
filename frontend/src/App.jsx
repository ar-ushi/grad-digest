import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "./composables/useAuth";
import Profile from "@/components/profile";

export default function App() {
  const auth = useAuth();

  const [email, setEmail] = useState("");
  const { session, loading, busy, isConfigured, sendLink, feedback } =
    auth ?? {};
  const canSignIn = isConfigured && typeof sendLink === "function";

  function handleSubmit(event) {
    event.preventDefault();
    if (canSignIn && !busy) sendLink(email.trim());
  }

  if (session) return <Profile key={session.user.id} session={session} />;

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <section className="w-full max-w-sm space-y-6" aria-labelledby="title">
        <header className="space-y-2">
          <h1 id="title" className="text-2xl font-semibold tracking-tight">
            Grad Digest
          </h1>
          <p className="text-muted-foreground">
            Your programs, requirements, and deadlines in one place.
          </p>
        </header>
        {loading ? (
          <p role="status">Loading your session…</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="h-11 text-base md:text-base"
                required
                disabled={busy}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <Button
              type="submit"
              className="h-11 w-full text-base"
              disabled={!canSignIn || busy}
            >
              {busy ? "Sending link…" : "Email me a sign-in link"}
            </Button>
          </form>
        )}
        {feedback && (
          <p
            role={feedback.type === "error" ? "alert" : "status"}
            className={
              feedback.type === "error" ? "text-sm text-destructive" : "text-sm"
            }
          >
            {feedback.text}
          </p>
        )}
      </section>
    </main>
  );
}
