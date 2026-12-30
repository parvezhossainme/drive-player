import { GoogleIcon } from "@/components/icons";

type Props = {
  next: string;
};

export default function SignInPrompt({ next }: Props) {
  return (
    <main className="folder-page">
      <div className="error-panel sign-in-panel">
        <span className="sign-in-icon">
          <GoogleIcon className="size-7" />
        </span>
        <p className="eyebrow">Private Drive access</p>
        <h1>Sign in to open this folder</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">
          Connect your Google account to browse your folders and stream videos. The app requests read-only access to
          Google Drive and never stores your files.
        </p>
        <a className="btn-google mt-6" href={`/api/auth/login?next=${encodeURIComponent(next)}`}>
          <GoogleIcon className="size-5" />
          Sign in with Google
        </a>
        <p className="mt-4 max-w-sm text-xs leading-5 text-[var(--faint)]">
          Session tokens stay in secure, HttpOnly cookies. Your Google password is never shared with this site.
        </p>
      </div>
    </main>
  );
}
