import { useEffect, useState } from "react";
import { Spinner } from "./ui";

/** A QR code for a link. The drawing library loads on first use. */
export function QrImage({ url, size = 160, label }: { url: string; size?: number; label: string }) {
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import("qrcode")
      .then((m) => m.default.toDataURL(url, { margin: 1, width: size * 3, errorCorrectionLevel: "M", color: { dark: "#0A0A0A", light: "#FFFFFF" } }))
      .then((d) => alive && setImg(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url, size]);
  return img ? <img src={img} alt={label} width={size} height={size} className="rounded-lg" /> : <div style={{ width: size, height: size }} className="flex items-center justify-center"><Spinner /></div>;
}
