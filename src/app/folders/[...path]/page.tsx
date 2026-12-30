import { headers, cookies } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import DriveErrorPanel from "@/components/drive-error-panel";
import FolderBrowser from "@/components/folder-browser";
import FolderLoading from "@/components/folder-loading";
import SignInPrompt from "@/components/sign-in-prompt";
import { readSession, isSessionExpired } from "@/lib/auth/session";
import { getDriveErrorInfo } from "@/lib/drive/errors";
import { getFolderContents } from "@/lib/drive/folders";
import { folderHref, isDriveId } from "@/lib/drive/urls";
import { checkRateLimit, clientKeyFromHeaders } from "@/lib/rate-limit";

export const instant = false;

type PageProps = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<{ v?: string | string[]; reauth?: string | string[] }>;
};

export default function FolderPage(props: PageProps) {
  return (
    <Suspense fallback={<FolderLoading />}>
      <FolderContent {...props} />
    </Suspense>
  );
}

async function FolderContent({ params, searchParams }: PageProps) {
  // Session, rate limiting and Drive access are per-request work.
  await io();

  const [{ path }, query, requestHeaders, cookieStore] = await Promise.all([
    params,
    searchParams,
    headers(),
    cookies(),
  ]);

  const rateLimit = checkRateLimit(
    `folder:${clientKeyFromHeaders(requestHeaders)}`,
    process.env.NODE_ENV === "development" ? 300 : 60,
  );

  if (!rateLimit.ok) {
    return (
      <DriveErrorPanel
        eyebrow="Slow down"
        title="Too many folder requests"
        message={`This browser has opened a lot of folders in a short time. Try again in ${rateLimit.retryAfterSeconds} seconds.`}
      />
    );
  }

  if (path.length === 0 || path.length > 12 || !path.every(isDriveId)) {
    return (
      <DriveErrorPanel
        title="That folder link is not valid"
        message="The link does not contain a usable Google Drive folder ID."
        hint="Open the folder in Google Drive and copy the full URL from the address bar."
      />
    );
  }

  const requestedVideo = Array.isArray(query.v) ? query.v[0] : query.v;
  const nextPath =
    folderHref(path) + (typeof requestedVideo === "string" && requestedVideo ? `?v=${encodeURIComponent(requestedVideo)}` : "");
  const alreadyRetried = (Array.isArray(query.reauth) ? query.reauth[0] : query.reauth) === "1";
  const retryPath = `${nextPath}${nextPath.includes("?") ? "&" : "?"}reauth=1`;

  const session = readSession(cookieStore);
  if (!session) {
    return <SignInPrompt next={nextPath} />;
  }

  if (isSessionExpired(session)) {
    if (session.refreshToken) {
      redirect(`/api/auth/refresh?next=${encodeURIComponent(nextPath)}`);
    }
    return <SignInPrompt next={nextPath} />;
  }

  let folder;
  try {
    folder = await getFolderContents(path, session.accessToken);
  } catch (error) {
    const info = getDriveErrorInfo(error);
    if (info.code === "unauthorized") {
      if (session.refreshToken && !alreadyRetried) {
        redirect(`/api/auth/refresh?force=1&next=${encodeURIComponent(retryPath)}`);
      }
      return <SignInPrompt next={nextPath} />;
    }
    if (info.code === "unknown") console.error("Drive folder load failed", error);
    return <DriveErrorPanel title={info.title} message={info.message} hint={info.hint} />;
  }

  return (
    <FolderBrowser
      folder={folder}
      initialVideoId={typeof requestedVideo === "string" ? requestedVideo : null}
    />
  );
}
