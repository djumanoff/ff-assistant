"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Сканирование камерой телефона (ZXing). Работает только по HTTPS (или на localhost).
 * Один и тот же код повторно принимается не чаще раза в 1.5 с, чтобы не задваивать.
 */
export function CameraScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const last = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    let controls: { stop: () => void } | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 120 });
        if (cancelled || !videoRef.current) return;
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          videoRef.current,
          (result) => {
            if (!result) return;
            const code = result.getText();
            const now = Date.now();
            if (code === last.current.code && now - last.current.at < 1500) return;
            last.current = { code, at: now };
            onCodeRef.current(code);
          },
        );
        if (cancelled) controls.stop();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setError(
          location.protocol !== "https:" && location.hostname !== "localhost"
            ? "Камера доступна только по HTTPS. Откройте приложение по защищённому адресу."
            : `Не удалось открыть камеру: ${msg}`,
        );
      }
    })();
    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="relative flex-1">
        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
        <div className="pointer-events-none absolute inset-x-8 top-1/2 h-32 -translate-y-1/2 rounded-xl border-4 border-white/80" />
        {error && <div className="absolute inset-x-4 top-4 rounded-lg bg-red-600 p-3 text-sm text-white">{error}</div>}
      </div>
      <div className="flex items-center gap-2 bg-black p-3">
        <div className="text-sm text-white/80">Наведите камеру на штрихкод. Сканирование идёт непрерывно.</div>
        <button onClick={onClose} className="btn-secondary ml-auto">Закрыть</button>
      </div>
    </div>
  );
}
