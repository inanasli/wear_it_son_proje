"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { activeProfileStorageKey } from "@/lib/profiles";
import type { Profile } from "@/lib/types";

type ProfileContextValue = {
  profiles: Profile[];
  activeProfile: Profile | null;
  activeProfileId: string;
  isProfileReady: boolean;
  selectProfile: (profileId: string) => void;
  clearProfile: () => void;
  createProfile: (input: { name: string; avatar?: string }) => Promise<Profile>;
  refreshProfiles: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState("");
  const [isProfileReady, setIsProfileReady] = useState(false);

  useEffect(() => {
    setActiveProfileId(localStorage.getItem(activeProfileStorageKey) || "");
    refreshProfiles().finally(() => setIsProfileReady(true));
  }, []);

  async function refreshProfiles() {
    const response = await fetch("/api/profiles");
    setProfiles(await response.json());
  }

  function selectProfile(profileId: string) {
    localStorage.setItem(activeProfileStorageKey, profileId);
    setActiveProfileId(profileId);
  }

  function clearProfile() {
    localStorage.removeItem(activeProfileStorageKey);
    setActiveProfileId("");
  }

  async function createProfile(input: { name: string; avatar?: string }) {
    const response = await fetch("/api/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const profile = await response.json();
    if (!response.ok) throw new Error(profile.error || "Profil oluşturulamadı.");
    setProfiles((current) => [...current, profile]);
    selectProfile(profile.id);
    return profile;
  }

  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === activeProfileId) || null,
    [profiles, activeProfileId],
  );

  return (
    <ProfileContext.Provider
      value={{
        profiles,
        activeProfile,
        activeProfileId,
        isProfileReady,
        selectProfile,
        clearProfile,
        createProfile,
        refreshProfiles,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useActiveProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error("useActiveProfile must be used inside ProfileProvider");
  return context;
}

export function profileQuery(profileId: string) {
  return `profileId=${encodeURIComponent(profileId)}`;
}
