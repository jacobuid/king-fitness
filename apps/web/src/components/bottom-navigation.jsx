import React from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChartNoAxesColumnIncreasing, Dumbbell, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { id: "plans", label: "Workouts", icon: CalendarDays },
  { id: "workouts", label: "Exercises", icon: Dumbbell },
  { id: "start", label: "Start workout", icon: Play },
  { id: "progress", label: "Progress", icon: ChartNoAxesColumnIncreasing },
];

export function BottomNavigation({ profile, activeView, moreControl }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {items.map(({ id, label, icon: Icon }) => (
        <Link
          key={id}
          to={id === "workouts" ? "/page/workouts" : `/page/home?view=${id}`}
          state={{ profile }}
          aria-current={activeView === id ? "page" : undefined}
          className={cn("bottom-nav__item", id === "start" && "bottom-nav__item--start")}
        >
          {id === "start"
            ? <span className="bottom-nav__play"><Icon aria-hidden="true" /></span>
            : <Icon aria-hidden="true" />}
          <span>{id === "start" ? <>Start<br />workout</> : label}</span>
        </Link>
      ))}
      {moreControl}
    </nav>
  );
}
