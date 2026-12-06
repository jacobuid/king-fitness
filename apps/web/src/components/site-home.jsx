import React from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { BottomNavigation } from "@/components/bottom-navigation";
import { ProfileAvatar } from "@/components/profile-avatar";
import { appConfig } from "@/lib/app-config";
import { WorkoutsLibrary } from "@/components/workouts-library";
import { PlansLibrary } from "@/components/plans-library";
import { WorkoutDetail } from "@/components/workout-detail";

const sections = {
  plans: { title: "Workouts", description: "Your workouts will appear here." },
  workouts: { title: "Exercises", description: "Your exercise library will appear here." },
  start: { title: "Start workout", description: "Choose a workout to get started." },
  progress: { title: "Progress", description: "Your workout progress will appear here." },
};

export function SiteHome({ profile, accountControl, moreControl, exerciseId }) {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const activeView = location.pathname.startsWith("/page/workouts")
    ? "workouts" : searchParams.get("view");
  const section = sections[activeView];
  const base = import.meta.env.BASE_URL;
  const isLibrary = activeView === "workouts" || activeView === "plans";
  let content;
  if (exerciseId) content = <WorkoutDetail key={`${profile.id}:${exerciseId}`}
    profile={profile} exerciseId={exerciseId} />;
  else if (activeView === "workouts") content = <WorkoutsLibrary key={profile.id} profile={profile} />;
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
