import Link from "next/link";

import AuthNotice from "@/components/auth-notice";
import FolderUrlForm from "@/components/folder-url-form";
import { FolderIcon, GoogleIcon, LinkIcon, PlayIcon, SparkIcon, VideoIcon } from "@/components/icons";

const steps = [
  {
    icon: GoogleIcon,
    title: "Sign in with Google",
    body: "Connect your account with read-only Drive access. Private folders and shared folders both work.",
  },
  {
    icon: LinkIcon,
    title: "Paste a folder link",
    body: "Open your Drive, copy a folder URL, and drop it in. Or start from My Drive and browse from there.",
  },
  {
    icon: VideoIcon,
    title: "Stream straight from Drive",
    body: "Playback goes directly from Google to your browser, with seeking and chunked MP4 streaming.",
  },
];

export default function HomePage() {
  return (
    <main className="landing">
      <section className="landing-hero">
        <div className="eyebrow-badge">
          <SparkIcon className="size-3.5" />
          Your Drive folder, on a proper screen
        </div>
        <h1 className="landing-title">
          Turn a Drive folder into a <span className="accent-text">private cinema</span>.
        </h1>
        <p className="landing-subtitle">
          Sign in with Google, paste a folder link, and start watching. No uploads, no copies, no clutter — just the
          videos already in your Drive.
        </p>

        <div className="mx-auto mt-9 max-w-2xl">
          <AuthNotice />
          <FolderUrlForm />
          <div className="landing-secondary-actions">
            <Link href="/folders/root" prefetch={false} className="btn-ghost">
              <FolderIcon className="size-4" />
              Open My Drive
            </Link>
            <span>You will be asked to sign in if you are not already.</span>
          </div>
        </div>
      </section>

      <section className="landing-features" aria-label="How it works">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <article key={step.title} className="feature-card">
              <div className="flex items-center justify-between">
                <span className="feature-icon">
                  <Icon className="size-5" />
                </span>
                <span className="font-mono text-[11px] text-[var(--faint)]">0{index + 1}</span>
              </div>
              <h2>{step.title}</h2>
              <p>{step.body}</p>
            </article>
          );
        })}
      </section>

      <section className="landing-note">
        <div className="landing-note-icon">
          <PlayIcon className="size-4" />
        </div>
        <div>
          <h2>Before you start</h2>
          <ul>
            <li>Sign in with the Google account that can open the folder you want to watch.</li>
            <li>MP4 (H.264/AAC) and WebM play broadly. MKV, AVI, and HEVC may not.</li>
            <li>Access is read-only. Tokens stay in secure cookies; your Google password never reaches this site.</li>
            <li>Playback streams directly from Google Drive. The service worker only adds your access token to video requests.</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
