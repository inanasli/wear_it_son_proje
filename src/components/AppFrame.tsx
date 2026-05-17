"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProfileProvider, useActiveProfile } from "@/components/ProfileContext";
import ProfileSelector from "@/components/ProfileSelector";

export default function AppFrame({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ProfileProvider>
      <AppFrameContent>{children}</AppFrameContent>
    </ProfileProvider>
  );
}

function AppFrameContent({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const { activeProfile, isProfileReady, clearProfile } = useActiveProfile();

  if (pathname === "/") {
    return <>{children}</>;
  }

  if (!isProfileReady || !activeProfile) {
    return <ProfileSelector compact />;
  }

  return (
    <>
      <header className="topbar">
        <Link className="brand" href="/">
          Wear It
        </Link>
        <nav>
          <Link href="/add-clothing">Kıyafet Ekle</Link>
          <Link href="/wardrobe">Dijital Dolap</Link>
          <Link href="/recommend">Öneri Al</Link>
        </nav>
        {activeProfile && (
          <div className="active-profile-pill">
            <span>{activeProfile.avatar || activeProfile.name[0]}</span>
            <strong>{activeProfile.name}</strong>
            <button type="button" className="secondary" onClick={clearProfile}>
              Profil değiştir
            </button>
          </div>
        )}
      </header>
      <main className="app-main">{children}</main>
    </>
  );
}
