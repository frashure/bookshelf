import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";

interface BarcodeScannerProps {
  onDetected: (isbn: string) => void;
}

type ScannerError = "insecure-context" | "camera-access";

export default function BarcodeScanner({ onDetected }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<ScannerError | null>(null);

  useEffect(() => {
    // The camera API is only exposed by browsers in a secure context (HTTPS, or
    // literally localhost/127.0.0.1). This app is designed to run over plain HTTP
    // on a LAN or VPN by default, so this isn't a permissions problem to retry —
    // detect it up front instead of waiting on a doomed getUserMedia call.
    if (!navigator.mediaDevices) {
      setError("insecure-context");
      return;
    }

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
      .catch(() => setError("camera-access"));

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [onDetected]);

  if (error === "insecure-context") {
    return <InsecureContextHelp />;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-stone-800 bg-black">
      {error === "camera-access" ? (
        <p className="p-4 text-sm text-red-400">
          Could not access the camera. Check permissions and try again.
        </p>
      ) : (
        <video ref={videoRef} className="w-full" muted playsInline />
      )}
    </div>
  );
}

function InsecureContextHelp() {
  const isFirefox = navigator.userAgent.includes("Firefox");

  return (
    <div className="space-y-3 rounded-lg border border-stone-800 bg-stone-900 p-4 text-sm text-stone-300">
      <p>
        Camera scanning needs a secure connection, and this app runs over plain HTTP on your local
        network by design. You can still add books with "Enter ISBN" below, or enable scanning for
        this browser:
      </p>
      {isFirefox ? (
        <ol className="list-decimal space-y-1 pl-4 text-stone-400">
          <li>
            Go to <code className="text-stone-300">about:config</code>
          </li>
          <li>
            Set <code className="text-stone-300">media.devices.insecure.enabled</code> and{" "}
            <code className="text-stone-300">media.getusermedia.insecure.enabled</code> to{" "}
            <code className="text-stone-300">true</code>
          </li>
          <li>Reload this page</li>
        </ol>
      ) : (
        <ol className="list-decimal space-y-1 pl-4 text-stone-400">
          <li>
            Go to{" "}
            <code className="text-stone-300">
              chrome://flags/#unsafely-treat-insecure-origin-as-secure
            </code>{" "}
            (<code className="text-stone-300">brave://flags/...</code> in Brave)
          </li>
          <li>
            Add <code className="text-stone-300">{window.location.origin}</code> and enable the
            flag
          </li>
          <li>Relaunch the browser</li>
        </ol>
      )}
    </div>
  );
}
