"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useRef, useEffect, type ComponentProps } from "react";
import { LoadingProgress } from "@/components/loading-progress";
import Image from "next/image";

type Preview = { noteId?: string; noteTitle?: string };

function NavigationProgress({noteId,noteTitle}: Preview) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(<>
    <LoadingProgress />
    {noteId && <div className="pointer-events-none fixed inset-0 z-50 bg-[#102a20]/25">
      <aside className="ml-auto h-full w-full max-w-[620px] overflow-hidden bg-[#f8faf8] shadow-2xl">
        <header className="border-b bg-white px-5 py-5 sm:px-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#819087]">Pakbon bekijken</p>
          <h2 className="mt-1 truncate text-2xl font-semibold">{noteTitle}</h2>
          <p className="mt-2 text-sm text-[#526057]" role="status">Gegevens laden…</p>
        </header>
        <div className="relative mx-5 mt-6 aspect-[3/4] overflow-hidden rounded-2xl bg-[#eef1ed] sm:mx-7">
          <Image unoptimized fill alt="" loading="eager" fetchPriority="high" className="object-contain" src={`/api/delivery-notes/photo?note=${noteId}&page=1`} onError={e=>{ e.currentTarget.hidden=true; }}/>
        </div>
      </aside>
    </div>}
  </>, document.body);
}

export default function NavigationLink({ children, noteId, noteTitle, ...props }: ComponentProps<typeof Link> & Preview) {
  const router = useRouter();
  const timer = useRef<number | undefined>(undefined);
  function cancel() { window.clearTimeout(timer.current); }
  useEffect(() => cancel, []);
  function prepare() {
    cancel();
    const href = props.href;
    if (noteId && typeof href === "string") {
      timer.current = window.setTimeout(() => router.prefetch(href), 160);
    }
  }
  return (
    <Link onMouseEnter={prepare} onFocus={prepare} onMouseLeave={cancel} onBlur={cancel} onClick={cancel} {...props}>
      {children}
      <NavigationProgress noteId={noteId} noteTitle={noteTitle}/>
    </Link>
  );
}
