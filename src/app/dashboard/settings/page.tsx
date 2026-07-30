"use client";

import { Suspense } from "react";
import { PlatformConnect } from "@/components/settings/PlatformConnect";

function SettingsPageInner() {
  return (
    <div className="space-y-5 animate-fade-in">
      <PlatformConnect />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsPageInner />
    </Suspense>
  );
}
