"use client";

import { useEffect, useState } from "react";

const MESSAGES: Record<string, string> = {
  config: "Google sign-in is not configured. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI.",
  access_denied: "Google sign-in was cancelled.",
  state: "The sign-in session expired or did not match. Try again.",
  expired: "Your Google session expired. Sign in again to continue.",
  oauth: "Google sign-in failed. Try again in a moment.",
};

export default function AuthNotice() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("auth_error");
    if (!code) return;
    // Reading the URL is an external browser read and only possible after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessage(MESSAGES[code] || MESSAGES.oauth);
    params.delete("auth_error");
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
  }, []);

  if (!message) return null;

  return (
    <div className="form-error auth-notice" role="alert">
      {message}
    </div>
  );
}
