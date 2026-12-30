import Link from "next/link";

import AuthMenu from "@/components/auth-menu";
import { PlayIcon } from "@/components/icons";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Drive Player home">
        <span className="brand-mark">
          <PlayIcon className="size-4" />
        </span>
        <span className="brand-name">Drive Player</span>
      </Link>
      <div className="header-right">
        <span className="header-tagline">Your Drive, on a proper screen.</span>
        <AuthMenu />
      </div>
    </header>
  );
}
