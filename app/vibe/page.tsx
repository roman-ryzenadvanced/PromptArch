"use client";

import { useEffect } from "react";
import dynamic from 'next/dynamic';
import modelAdapter from "@/lib/services/adapter-instance";

const AIAssist = dynamic(() => import("@/components/AIAssist"), { ssr: false });

export default function VibePage() {
  useEffect(() => {
    console.log("[Vibe] Initializing services...");
    modelAdapter["qwenService"]["initialize"]?.();
  }, []);

  return (
    <div className="fixed inset-0 bg-[#050508] overflow-hidden">
      <AIAssist vibeMode />
    </div>
  );
}
