"use client";

import React, { useEffect, useState } from "react";
import { getActiveAppAlert } from "@/server/actions/app-alert-actions";
import type { AppAlert } from "@prisma/client";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, Info, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadAppApk } from "@/lib/client/download-apk";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";

export const OPEN_APP_ALERT_EVENT = "open-durio-app-alert";

export function triggerAppAlertModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_APP_ALERT_EVENT));
  }
}

function isVersionLower(current: string, target: string): boolean {
  const c = current.replace(/^v/i, "").split(".").map((part) => parseInt(part, 10) || 0);
  const t = target.replace(/^v/i, "").split(".").map((part) => parseInt(part, 10) || 0);
  const len = Math.max(c.length, t.length);
  for (let i = 0; i < len; i++) {
    const cv = c[i] || 0;
    const tv = t[i] || 0;
    if (cv < tv) return true;
    if (cv > tv) return false;
  }
  return false;
}

export default function InAppAlertModal() {
  const [alertData, setAlertData] = useState<AppAlert | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      const res = await getActiveAppAlert();
      if (isMounted && res.success && res.data) {
        setAlertData(res.data);

        const isNative = Capacitor.isNativePlatform();
        const isMobile = window.innerWidth < 768 || isNative;

        const dismissedKey = `durio_alert_dismissed_${res.data.id}`;
        const isDismissed = sessionStorage.getItem(dismissedKey);

        if (isMobile && !isDismissed) {
          if (isNative) {
            try {
              const info = await App.getInfo();
              if (info?.version && !isVersionLower(info.version, res.data.version)) {
                return;
              }
            } catch {
              // Proceed if version check fails
            }
          }
          setIsOpen(true);
        }
      }
    }

    load();

    const handleOpenEvent = () => {
      setIsOpen(true);
    };

    window.addEventListener(OPEN_APP_ALERT_EVENT, handleOpenEvent);
    return () => {
      isMounted = false;
      window.removeEventListener(OPEN_APP_ALERT_EVENT, handleOpenEvent);
    };
  }, []);

  if (!alertData) return null;

  const handleClose = () => {
    sessionStorage.setItem(`durio_alert_dismissed_${alertData.id}`, "true");
    setIsOpen(false);
  };

  const handleDownload = () => {
    downloadAppApk(alertData.downloadUrl);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            className="relative w-full max-w-sm max-h-[88vh] rounded-2xl bg-card border border-border p-5 sm:p-6 shadow-2xl flex flex-col z-10 space-y-4 overflow-y-auto"
          >
            <button
              onClick={handleClose}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Info size={20} />
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Update Notice
                </span>
                <div className="text-xs font-semibold px-2 py-0.5 rounded bg-secondary text-secondary-foreground inline-block ml-2">
                  v{alertData.version}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground tracking-tight">
                {alertData.title}
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {alertData.description}
              </p>
            </div>

            {alertData.changelog && alertData.changelog.length > 0 && (
              <div className="rounded-xl border border-border/50 bg-secondary/30 p-3 space-y-2">
                <span className="text-[11px] font-semibold text-foreground uppercase tracking-wider">
                  What is new
                </span>
                <ul className="space-y-1.5">
                  {alertData.changelog.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-muted-foreground"
                    >
                      <CheckCircle2
                        size={14}
                        className="text-primary mt-0.5 shrink-0"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-2 flex flex-col gap-2">
              <Button
                onClick={handleDownload}
                className="w-full font-semibold gap-2 py-5"
              >
                <Download size={16} />
                Download and Install APK
              </Button>
              <Button
                variant="ghost"
                onClick={handleClose}
                className="w-full text-xs text-muted-foreground hover:text-foreground"
              >
                Dismiss
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
