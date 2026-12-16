"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function ProcessingRefresh({ ids }: { ids: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!ids) return;
    const pending = ids.split(",");
    const client = createClient();
    let stopped = false;
    let busy = false;
    async function check() {
      if (busy || document.hidden || stopped) return;
      busy = true;
      try {
        const { data, error } = await client.from("delivery_notes").select("id,status").in("id", pending);
        if (stopped) return;
        if (error || !data || data.length !== pending.length || data.some(n => n.status !== "processing")) {
          router.refresh();
        }
      } finally {
        busy = false;
      }
    }
    const timer = window.setInterval(check, 4000);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [ids, router]);
  return null;
}
