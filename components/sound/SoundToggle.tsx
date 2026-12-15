"use client";

import { toggleMuted, useMuted } from "./sfx";

/** A speaker, with sound waves when on and a cross when muted. For a 20×20 viewBox. */
export function SpeakerPaths({ on }: { on: boolean }) {
  return (
    <>
      <path d="M2.5 7.5h3.2L10.5 3.8v12.4L5.7 12.5H2.5z" fill="currentColor" />
      {on ? (
        <path
          d="M13.4 7.2a4 4 0 0 1 0 5.6M15.8 4.9a7.3 7.3 0 0 1 0 10.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : (
        <path d="M13.5 7.5l4.6 5M18.1 7.5l-4.6 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </>
  );
}

/** The landing page's sound switch: the icon shows the state, and it's a toggle for screen readers. */
export function SoundToggle({ className = "" }: { className?: string }) {
  const muted = useMuted();
  return (
    <button
      type="button"
      aria-pressed={!muted}
      onClick={toggleMuted}
      title={muted ? "Turn sound effects on" : "Mute sound effects"}
      className={`type-body -mr-2 inline-flex h-11 items-center gap-2 rounded-[3px] px-2 transition-colors hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)] ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
        <SpeakerPaths on={!muted} />
      </svg>
      Sound
    </button>
  );
}
