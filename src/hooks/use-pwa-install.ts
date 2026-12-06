import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

const INSTALLED_STORAGE_KEY = "pulse-aitm-pwa-installed";

function detectStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const matchStandalone = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone,
  );
  const androidAppReferrer = document.referrer.startsWith("android-app://");
  return matchStandalone || iosStandalone || androidAppReferrer;
}

function detectIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (ua.includes("mac") && navigator.maxTouchPoints > 1);
}

/**
 * Manages Web App (PWA) installation state, native `beforeinstallprompt` triggering,
 * iOS/fallback installation guidance, and permanent auto-hiding once installed.
 */
export function usePwaInstall() {
  const [mounted, setMounted] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDialogOpen, setInstallDialogOpen] = useState(false);
  const [isIos, setIsIos] = useState(false);

  const markInstalled = useCallback((showToast = true) => {
    setIsInstalled(true);
    setDeferredPrompt(null);
    setInstallDialogOpen(false);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(INSTALLED_STORAGE_KEY, "true");
      } catch {
        // Ignore storage quota errors in private browsing
      }
    }
    if (showToast) {
      toast.success("PULSE-AITM Web App installed! You can launch it from your home screen.");
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    setIsIos(detectIosDevice());

    const storedInstalled = (() => {
      try {
        return window.localStorage.getItem(INSTALLED_STORAGE_KEY) === "true";
      } catch {
        return false;
      }
    })();

    if (detectStandaloneMode() || storedInstalled) {
      setIsInstalled(true);
    }

    const navWithRelated = navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<{ platform?: string }[]>;
    };
    if (typeof navWithRelated.getInstalledRelatedApps === "function") {
      void navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            markInstalled(false);
          }
        })
        .catch(() => {
          // Non-critical browser capability check
        });
    }

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (!detectStandaloneMode()) {
        setDeferredPrompt(event as BeforeInstallPromptEvent);
      }
    };

    const onAppInstalled = () => {
      markInstalled(true);
    };

    const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
    const onDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        markInstalled(false);
      }
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    mediaQuery?.addEventListener("change", onDisplayModeChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      mediaQuery?.removeEventListener("change", onDisplayModeChange);
    };
  }, [markInstalled]);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          markInstalled(true);
        } else {
          setDeferredPrompt(null);
        }
        return;
      } catch {
        // Fall back to guided install modal if native prompt cannot be reused
      }
    }
    setInstallDialogOpen(true);
  }, [deferredPrompt, markInstalled]);

  return {
    canShowInstallButton: mounted && !isInstalled,
    hasNativePrompt: Boolean(deferredPrompt),
    isIos,
    installDialogOpen,
    setInstallDialogOpen,
    triggerInstall,
    markInstalled,
  };
}
