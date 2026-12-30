import Link from "next/link";

import { ArrowLeftIcon, WarningIcon } from "@/components/icons";

type Props = {
  title: string;
  message: string;
  hint?: string;
  eyebrow?: string;
};

export default function DriveErrorPanel({ title, message, hint, eyebrow = "Drive folder" }: Props) {
  return (
    <main className="folder-page">
      <div className="error-panel" role="alert">
        <span className="error-icon">
          <WarningIcon className="size-6" />
        </span>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="mt-2 max-w-lg text-sm leading-6 text-[var(--muted)]">{message}</p>
        {hint ? <p className="mt-3 max-w-lg text-xs leading-5 text-[var(--faint)]">{hint}</p> : null}
        <Link href="/" className="btn-primary mt-6">
          <ArrowLeftIcon className="size-4" />
          Open another folder
        </Link>
      </div>
    </main>
  );
}
