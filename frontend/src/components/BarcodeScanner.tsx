import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";

interface BarcodeScannerProps {
  onDetected: (isbn: string) => void;
}

export default function BarcodeScanner({ onDetected }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const reader = new BrowserMultiFormatReader();
    const foundRef = { current: false };
    let controls: { stop: () => void } | undefined;
    let cancelled = false;

    reader
      .decodeFromVideoDevice(undefined, videoRef.current ?? undefined, (result) => {
        if (result && !cancelled && !foundRef.current) {
          foundRef.current = true;
          onDetected(result.getText());
        }
      })
      .then((c) => {
        controls = c;
      })
      .catch(() => setError("Could not access the camera. Check permissions and try again."));

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [onDetected]);

  return (
    <div className="overflow-hidden rounded-lg border border-stone-800 bg-black">
      {error ? (
        <p className="p-4 text-sm text-red-400">{error}</p>
      ) : (
        <video ref={videoRef} className="w-full" muted playsInline />
      )}
    </div>
  );
}
