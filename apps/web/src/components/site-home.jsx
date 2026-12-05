import React from "react";
import { ProfileAvatar } from "@/components/profile-avatar";
import { appConfig } from "@/lib/app-config";

export function SiteHome({ profile, accountControl }) {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="login-page profiles" style={{
      "--login-mobile-background": `url("${base}images/bg-login-mobile.png")`,
      "--login-tablet-background": `url("${base}images/bg-login-tablet.png")`,
    }}>
      <div className="profiles__toolbar">{accountControl}</div>
      <main className="profiles__main">
        <img className="profiles__logo" src={appConfig.logoUrl} alt={appConfig.name} />
        <section className="site-home">
          <ProfileAvatar avatar={profile.avatar} className="profile-row__avatar" />
          <h1>Welcome, {profile.name}.</h1>
          <p>Your King Fitness space.</p>
        </section>
      </main>
    </div>
  );
}
