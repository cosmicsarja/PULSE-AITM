import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

import { useAuth } from "@/lib/auth-context";
import { createStartupAudio, type StartupAudioController } from "@/lib/startup-audio";
import { cn } from "@/lib/utils";

const CO_DEVELOPERS = ["Rishikesh", "Pranav", "Santosh"] as const;
const MIN_SPLASH_MS = 3000;
const FADE_OUT_MS = 450;

/**
 * Industry-grade mobile-first app launch splash featuring kinetic optical rings,
 * editorial typography for the Community Project engineering team, and mild ambient audio.
 */
export function StartupSplash() {
  const { loading: authLoading } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [canSkip, setCanSkip] = useState(false);
  const [audioState, setAudioState] = useState<"playing" | "muted" | "needs_tap">("needs_tap");
  const audioRef = useRef<StartupAudioController | null>(null);
  const mutedByUserRef = useRef(false);

  useEffect(() => {
    const controller = createStartupAudio();
    audioRef.current = controller;

    void controller.tryAutoPlay().then((res) => {
      if (res === "playing") {
        setAudioState("playing");
      } else {
        setAudioState("needs_tap");
      }
    });

    const unlockOnGesture = () => {
      if (mutedByUserRef.current || !audioRef.current) return;
      void audioRef.current.unlockAndPlay().then((ok) => {
        if (ok) setAudioState("playing");
      });
    };

    window.addEventListener("pointerdown", unlockOnGesture, { once: true });
    window.addEventListener("keydown", unlockOnGesture, { once: true });

    const skipTimer = window.setTimeout(() => setCanSkip(true), 650);
    const minTimer = window.setTimeout(() => setMinElapsed(true), MIN_SPLASH_MS);

    return () => {
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
      window.clearTimeout(skipTimer);
      window.clearTimeout(minTimer);
      controller.stop();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!minElapsed || authLoading || exiting || dismissed) return;
    setExiting(true);
    audioRef.current?.stop();
    const fadeTimer = window.setTimeout(() => setDismissed(true), FADE_OUT_MS);
    return () => window.clearTimeout(fadeTimer);
  }, [minElapsed, authLoading, exiting, dismissed]);

  const toggleAudio = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (audioState === "playing") {
      mutedByUserRef.current = true;
      audioRef.current?.stop();
      setAudioState("muted");
      return;
    }
    mutedByUserRef.current = false;
    if (!audioRef.current) {
      audioRef.current = createStartupAudio();
    }
    const ok = await audioRef.current.unlockAndPlay();
    if (ok) setAudioState("playing");
  };

  const handleSkip = () => {
    if (exiting || dismissed) return;
    setExiting(true);
    audioRef.current?.stop();
    window.setTimeout(() => setDismissed(true), 260);
  };

  if (dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Opening PULSE-AITM Community Project"
      className={cn(
        "fixed inset-0 z-[100] flex min-h-dvh flex-col justify-between overflow-hidden px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] text-white transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
        exiting ? "pointer-events-none scale-[1.03] opacity-0" : "opacity-100",
      )}
      style={{
        background:
          "radial-gradient(520px circle at 20% 14%, oklch(0.52 0.16 250 / 0.28), transparent 62%), radial-gradient(460px circle at 84% 82%, oklch(0.75 0.13 80 / 0.14), transparent 60%), linear-gradient(180deg, oklch(0.115 0.036 258) 0%, oklch(0.145 0.044 256) 100%)",
      }}
    >
      {/* Top quiet header row */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <span className="pulse-splash-fade inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.22em] text-blue-200/75 uppercase">
          <span className="size-1.5 rounded-full bg-amber-300/90" />
          AITM · CSE
        </span>

        <button
          type="button"
          onClick={(e) => void toggleAudio(e)}
          aria-label={audioState === "playing" ? "Mute ambient sound" : "Play ambient sound"}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 text-[10px] font-medium text-blue-100/80 backdrop-blur-md transition-colors hover:bg-white/12 active:scale-95"
        >
          {audioState === "playing" ? (
            <>
              <Volume2 className="size-3.5 text-amber-300" />
              <span className="flex items-end gap-[2px]">
                <span className="pulse-eq-bar h-2 w-[2px] rounded-full bg-amber-300" />
                <span
                  style={{ animationDelay: "180ms" }}
                  className="pulse-eq-bar h-3 w-[2px] rounded-full bg-blue-300"
                />
                <span
                  style={{ animationDelay: "340ms" }}
                  className="pulse-eq-bar h-1.5 w-[2px] rounded-full bg-amber-300"
                />
              </span>
            </>
          ) : (
            <>
              <VolumeX className="size-3.5 text-blue-200/70" />
              <span>{audioState === "needs_tap" ? "Sound" : "Muted"}</span>
            </>
          )}
        </button>
      </div>

      {/* Center cinematic focal stack (Mobile-First) */}
      <div className="mx-auto flex w-full max-w-sm flex-col items-center text-center">
        {/* Precision dual-orbital glass crest */}
        <div className="pulse-splash-emblem relative grid size-28 place-items-center sm:size-32">
          <div className="pulse-orbit-outer pointer-events-none absolute inset-0 rounded-full border border-blue-400/20 border-t-blue-300/75" />
          <div className="pulse-orbit-inner pointer-events-none absolute inset-2.5 rounded-full border border-amber-300/15 border-b-amber-300/70" />
          <div className="pointer-events-none absolute inset-5 rounded-full bg-blue-500/25 blur-xl" />
          <img
            src="/pulse-aitm-logo.png"
            alt="PULSE-AITM Emblem"
            className="relative size-18 rounded-[18px] border border-white/25 object-cover shadow-[0_14px_34px_-6px_rgba(0,0,0,0.65)] sm:size-20"
          />
        </div>

        {/* Crisp title lockup */}
        <div className="pulse-splash-rise mt-5" style={{ animationDelay: "160ms" }}>
          <h1 className="text-[26px] font-semibold tracking-[0.06em] text-white sm:text-3xl">
            PULSE<span className="font-light text-blue-300/90">-AITM</span>
          </h1>
          <p className="mt-1.5 text-[10px] font-medium tracking-[0.24em] text-blue-200/65 uppercase">
            Community Project · 1BCP308
          </p>
        </div>

        {/* Minimal hairline divider */}
        <div
          className="pulse-splash-line my-6 h-px w-24 bg-gradient-to-r from-transparent via-amber-300/55 to-transparent"
          style={{ animationDelay: "360ms" }}
        />

        {/* Editorial Team Reveal: Lead Dev prominent, Co-Devs balanced */}
        <div className="w-full space-y-4">
          <div className="pulse-splash-rise" style={{ animationDelay: "460ms" }}>
            <p className="text-[9px] font-semibold tracking-[0.28em] text-amber-300/90 uppercase">
              Lead Developer
            </p>
            <p className="mt-1.5 bg-gradient-to-b from-white via-white to-blue-100/80 bg-clip-text text-[22px] font-semibold tracking-tight text-transparent sm:text-2xl">
              Shivaprasad{" "}
              <span className="ml-1 inline-block rounded-full border border-amber-300/35 bg-amber-300/12 px-2 py-0.5 align-middle text-[9px] font-semibold tracking-[0.12em] text-amber-200 uppercase">
                Lead Dev
              </span>
            </p>
          </div>

          <div className="pulse-splash-rise pt-1" style={{ animationDelay: "760ms" }}>
            <p className="mb-2 text-[9px] font-medium tracking-[0.24em] text-blue-200/55 uppercase">
              Co-Developers
            </p>
            <div className="grid grid-cols-3 gap-2">
              {CO_DEVELOPERS.map((name, index) => (
                <div
                  key={name}
                  style={{ animationDelay: `${820 + index * 120}ms` }}
                  className="pulse-splash-rise rounded-xl border border-white/10 bg-white/[0.045] px-2 py-2 text-[12px] font-medium tracking-wide text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md"
                >
                  {name}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom sleek loading bar & skip */}
      <div className="mx-auto w-full max-w-sm space-y-3">
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
          <div className="pulse-splash-progress h-full rounded-full bg-gradient-to-r from-blue-400 via-blue-200 to-amber-300" />
        </div>
        <div className="flex h-6 items-center justify-between text-[10px] tracking-wide text-blue-200/65">
          <span>
            {authLoading
              ? "Synchronizing CS Department…"
              : minElapsed
                ? "Entering workspace"
                : "Preparing PULSE-AITM"}
          </span>
          {canSkip && (
            <button
              type="button"
              onClick={handleSkip}
              className="rounded-full px-2.5 py-1 text-[10px] font-medium tracking-wider text-white/75 uppercase transition-colors hover:bg-white/10 hover:text-white active:scale-95"
            >
              Skip
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
