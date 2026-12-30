"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { FolderIcon, LinkIcon, PlayIcon } from "@/components/icons";
import { parseFolderInput } from "@/lib/drive/urls";

const RECENTS_KEY = "drive-player:recents";

type RecentFolder = {
  id: string;
  name: string;
  openedAt: number;
};

export default function FolderUrlForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [recents, setRecents] = useState<RecentFolder[]>([]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(RECENTS_KEY) || "[]") as RecentFolder[];
      if (Array.isArray(stored)) {
        // localStorage is an external store and is only readable after mount.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRecents(stored.filter((item) => item && typeof item.id === "string" && typeof item.name === "string"));
      }
    } catch {
      // Storage is optional.
    }
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseFolderInput(value);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    setError(null);
    router.push(`/folders/${encodeURIComponent(parsed.id)}`);
  }

  function clearRecents() {
    try {
      localStorage.removeItem(RECENTS_KEY);
    } catch {
      // Storage is optional.
    }
    setRecents([]);
  }

  return (
    <div className="w-full">
      <form onSubmit={submit} className="folder-form" noValidate>
        <label htmlFor="folder-url" className="sr-only">
          Google Drive folder link
        </label>
        <div className="folder-form-input">
          <LinkIcon />
          <input
            id="folder-url"
            name="folder-url"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://drive.google.com/drive/folders/…"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              if (error) setError(null);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "folder-url-error" : undefined}
          />
        </div>
        <button type="submit" className="btn-primary">
          <PlayIcon className="size-4" />
          Open folder
        </button>
      </form>

      {error ? (
        <p id="folder-url-error" className="form-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="mt-3 text-sm text-[var(--faint)]">
          Use the Google account that can open the folder. Private and shared folders both work.
        </p>
      )}

      {recents.length > 0 ? (
        <div className="mt-10 text-left">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="eyebrow">Recent folders</h2>
            <button type="button" onClick={clearRecents} className="text-xs text-[var(--faint)] hover:text-[var(--text)]">
              Clear
            </button>
          </div>
          <ul className="grid gap-2">
            {recents.map((folder) => (
              <li key={folder.id}>
                <Link
                  href={`/folders/${encodeURIComponent(folder.id)}`}
                  prefetch={false}
                  className="recent-folder"
                >
                  <span className="recent-folder-icon">
                    <FolderIcon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  <span className="text-xs text-[var(--faint)]">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
