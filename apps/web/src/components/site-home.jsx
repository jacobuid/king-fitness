import React from "react";
import { useSearchParams } from "react-router-dom";
import { BottomNavigation } from "@/components/bottom-navigation";
import { ProfileAvatar } from "@/components/profile-avatar";
import { appConfig } from "@/lib/app-config";
import { WorkoutsLibrary } from "@/components/workouts-library";
import { PlansLibrary } from "@/components/plans-library";

const sections = {
  plans: { title: "Plans", description: "Your workout plans will appear here." },
  workouts: { title: "Workouts", description: "Your workout library will appear here." },
  start: { title: "Start workout", description: "Choose a workout to get started." },
  progress: { title: "Progress", description: "Your workout progress will appear here." },
};

export function SiteHome({ profile, accountControl, moreControl }) {
  const [searchParams] = useSearchParams();
  const activeView = searchParams.get("view");
  const section = sections[activeView];
  const base = import.meta.env.BASE_URL;
  const isLibrary = activeView === "workouts" || activeView === "plans";
  let content;
  if (activeView === "workouts") content = <WorkoutsLibrary key={profile.id} profile={profile} />;
  else if (activeView === "plans") content = <PlansLibrary key={profile.id} profile={profile} />;
  else content = <section className="site-home">
    <ProfileAvatar avatar={profile.avatar} className="profile-row__avatar" />
    <h1>{section ? section.title : `Welcome, ${profile.name}.`}</h1>
    <p>{section ? section.description : "Your King Fitness space."}</p>
  </section>;
  return (
    <div className="login-page profiles profiles--with-navigation" style={{
      "--login-mobile-background": `url("${base}images/bg-login-mobile.png")`,
      "--login-tablet-background": `url("${base}images/bg-login-tablet.png")`,
    }}>
      <div className="profiles__toolbar">{accountControl}</div>
      <main id="main" className={`profiles__main ${isLibrary ? "profiles__main--library" : ""}`}>
        <img className="profiles__logo" src={appConfig.logoUrl} alt={appConfig.name} />
        {content}
      </main>
      <BottomNavigation profile={profile} activeView={activeView} moreControl={moreControl} />
    </div>
  );
}
