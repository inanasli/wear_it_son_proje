"use client";

import { useRouter } from "next/navigation";
import WardrobeExperience from "@/components/WardrobeExperience";
import { useActiveProfile } from "@/components/ProfileContext";
import ProfileSelector from "@/components/ProfileSelector";

export default function HomePage() {
  const router = useRouter();
  const { activeProfile, isProfileReady } = useActiveProfile();

  if (!isProfileReady || !activeProfile) {
    return <ProfileSelector />;
  }

  return (
    <main className="min-h-screen bg-[#070605] text-zinc-950">
      <WardrobeExperience onEnterApp={() => router.push("/wardrobe")} />
    </main>
  );
}
