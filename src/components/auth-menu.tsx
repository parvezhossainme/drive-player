"use client";

/* eslint-disable @next/next/no-img-element */

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { GoogleIcon } from "@/components/icons";
import type { SessionUser } from "@/lib/auth/types";

type SessionResponse = {
  user: SessionUser | null;
  configured: boolean;
};

export default function AuthMenu() {
  const pathname = usePathname();
  const [state, setState] = useState<SessionResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<SessionResponse>)
      .then((data) => {
        if (!cancelled) setState(data);
      })
      .catch(() => {
        if (!cancelled) setState({ user: null, configured: true });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!state) {
    return <span className="auth-placeholder" aria-hidden="true" />;
  }

  if (!state.user) {
    if (!state.configured) {
      return <span className="auth-unconfigured">Sign-in not configured</span>;
    }
    return (
      <a
        className="btn-google btn-google-sm"
        href={`/api/auth/login?next=${encodeURIComponent(pathname || "/")}`}
      >
        <GoogleIcon className="size-4" />
        Sign in
      </a>
    );
  }

  const initial = (state.user.name || state.user.email || "G").slice(0, 1).toUpperCase();

  return (
    <div className="auth-menu">
      <span className="auth-user">
        {state.user.picture ? (
          <img src={state.user.picture} alt="" className="auth-avatar" referrerPolicy="no-referrer" />
        ) : (
          <span className="auth-avatar auth-avatar-fallback">{initial}</span>
        )}
        <span className="auth-name" title={state.user.email || state.user.name}>
          {state.user.name || state.user.email}
        </span>
      </span>
      <form
        action="/api/auth/logout"
        method="post"
        onSubmit={() => {
          navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_TOKEN" });
        }}
      >
        <button type="submit" className="btn-ghost btn-signout">
          Sign out
        </button>
      </form>
    </div>
  );
}
