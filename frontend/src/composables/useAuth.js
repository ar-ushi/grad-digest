import { useState, useEffect } from "react";
import { supabase } from "../supabase";

export function useAuth() {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "INITIAL_SESSION") {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function sendLink(email) {
    setFeedback(null);
    if (!supabase) {
      setFeedback({ type: "error", text: "Sign-in is not configured yet." });
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;
      setFeedback({ type: "success", text: "Check your email for a sign-in link." });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error?.message || "Could not send a sign-in link. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return { session, loading, isConfigured: Boolean(supabase), busy, feedback, sendLink };
}
