"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useActiveProfile } from "@/components/ProfileContext";

export default function ProfileSelector({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { profiles, selectProfile, createProfile, isProfileReady } = useActiveProfile();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleCreate() {
    if (!name.trim()) {
      setMessage("Profil adı gir.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await createProfile({ name, avatar });
      router.push("/wardrobe");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Profil oluşturulamadı.");
    } finally {
      setSaving(false);
    }
  }

  function choose(profileId: string) {
    selectProfile(profileId);
    router.push("/wardrobe");
  }

  return (
    <section className={compact ? "profile-screen compact" : "profile-screen"}>
      <div className="profile-panel">
        <div className="profile-heading">
          <span className="profile-eyebrow">Profil Seç</span>
          <h1 className="profile-title">Kimin dolabına giriyoruz?</h1>
          <p>Her profil kendi kıyafetlerini, kombinlerini ve stil tercihlerini ayrı tutar.</p>
        </div>

        {!isProfileReady && <div className="message">Profiller yükleniyor...</div>}

        <div className="profile-grid">
          {profiles.map((profile) => (
            <button className="profile-card" key={profile.id} type="button" onClick={() => choose(profile.id)}>
              <span className="profile-avatar">{profile.avatar || profile.name[0]}</span>
              <span className="profile-card-copy">
                <strong>{profile.name}</strong>
                <small>Dolabı aç</small>
              </span>
            </button>
          ))}
        </div>

        <div className="profile-create">
          <div className="profile-create-copy">
            <h2>Yeni Profil Oluştur</h2>
            <p>Kendi dolabın için ayrı bir profil aç.</p>
          </div>
          <div className="profile-create-form">
            <div className="profile-inputs">
              <label>
                Profil adı
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Örn. Zeynep" />
              </label>
              <label>
                Avatar
                <input value={avatar} onChange={(event) => setAvatar(event.target.value)} placeholder="Z" maxLength={2} />
              </label>
            </div>
            <button type="button" onClick={handleCreate} disabled={saving}>
              {saving ? "Oluşturuluyor..." : "Yeni Profil Oluştur"}
            </button>
          </div>
          {message && <div className="message error">{message}</div>}
        </div>
      </div>
    </section>
  );
}
