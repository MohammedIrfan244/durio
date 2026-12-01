"use client";

export function downloadAppApk(pathOrUrl?: string) {
  if (typeof window === "undefined") return;

  const target = pathOrUrl || "/downloads/durio.apk";
  const fullUrl = target.startsWith("http")
    ? target
    : `${window.location.origin}${target.startsWith("/") ? target : `/${target}`}`;

  const isAndroid = /android/i.test(navigator.userAgent);

  if (isAndroid) {
    const opened = window.open(fullUrl, "_system");
    if (!opened) {
      window.location.href = fullUrl;
    }
    return;
  }

  const link = document.createElement("a");
  link.href = fullUrl;
  link.download = "durio.apk";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
