"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAccess } from "./access-control";
import { ScrollBackControls } from "./scroll-back-controls";
import { AppEnhancements } from "./app-enhancements";
import { MethApplication } from "./meth-app";
import { VeynApplication } from "./veyn-app";

export function BusinessApplicationRouter({ children }: { children: ReactNode }) {
  const { businessId } = useAccess();
  const pathname = usePathname();
  useEffect(() => {
    if (businessId === "seiko") document.body.dataset.seikoPalette = "true";
    else delete document.body.dataset.seikoPalette;
    return () => { delete document.body.dataset.seikoPalette; };
  }, [businessId]);

  if ((pathname === "/backups" || pathname === "/activity" || pathname === "/outputs")) return <><ScrollBackControls/>{children}</>;

  if (businessId === "veyn-health") return <VeynApplication/>;
  if (businessId === "meth") return <MethApplication/>;

  return <>
    <AppEnhancements/>
    {children}
  </>;
}
