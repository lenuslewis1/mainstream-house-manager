"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppButton() {
  const installPrompt = useRef<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const [instructions, setInstructions] = useState<"apple" | "android" | null>(null);

  useEffect(() => {
    function captureInstallPrompt(event: Event) {
      if (!window.matchMedia("(pointer: coarse)").matches) return;
      event.preventDefault();
      installPrompt.current = event as InstallPromptEvent;
    }

    function markInstalled() {
      installPrompt.current = null;
      setInstalled(true);
    }

    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);

  async function install() {
    if (instructions) {
      setInstructions(null);
      return;
    }

    const event = installPrompt.current;
    if (event) {
      installPrompt.current = null;
      setPrompting(true);
      try {
        const { outcome } = await event.prompt();
        if (outcome === "accepted") setInstalled(true);
        return;
      } catch {
        // Offer browser menu instructions if the saved prompt is unavailable.
      } finally {
        setPrompting(false);
      }
    }

    const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent)
      || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    setInstructions(isAppleMobile ? "apple" : "android");
  }

  if (installed) return null;

  return (
    <div className="auth-install">
      <button
        type="button"
        className="auth-install-button"
        aria-expanded={Boolean(instructions)}
        aria-controls="auth-install-help"
        disabled={prompting}
        onClick={install}
      >
        <Download size={17} aria-hidden="true" />
        Install App
      </button>
      <p className="auth-install-help" id="auth-install-help" hidden={!instructions}>
        {instructions === "apple" ? (
          <>Open this page in Safari. Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.</>
        ) : (
          <>Open this page in Chrome. In the <strong>⋮</strong> menu, choose <strong>Install app</strong> or <strong>Install and create shortcut</strong>, then tap <strong>Install</strong>.</>
        )}
        {" "}Launch Mainstream Manager from your home screen.
      </p>
    </div>
  );
}
