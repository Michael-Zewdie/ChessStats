import { useCallback, useEffect, useState, type RefObject } from "react";

type PermissionRequest = () => Promise<"granted" | "denied">;
const requestPermission = (): PermissionRequest | undefined =>
  (typeof DeviceOrientationEvent !== "undefined"
    ? (DeviceOrientationEvent as unknown as { requestPermission?: PermissionRequest }).requestPermission
    : undefined);

/**
 * Shifts the HUD layers a little as the phone tilts, by setting --px / --py on `ref`.
 * Android starts right away; iOS needs a tap first (`enable`), because Safari asks permission.
 */
export function useDeviceTilt(ref: RefObject<HTMLElement | null>, strength = 10) {
  const needsPermission = !!requestPermission();
  const [enabled, setEnabled] = useState(!needsPermission);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      const x = Math.max(-1, Math.min(1, e.gamma / 35));
      const y = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
      el.style.setProperty("--px", `${(x * strength).toFixed(1)}px`);
      el.style.setProperty("--py", `${(y * strength).toFixed(1)}px`);
    };
    window.addEventListener("deviceorientation", onTilt);
    return () => window.removeEventListener("deviceorientation", onTilt);
  }, [ref, enabled, strength]);

  const enable = useCallback(async () => {
    const ask = requestPermission();
    if (!ask) return setEnabled(true);
    try {
      setEnabled((await ask()) === "granted");
    } catch {
      setEnabled(false);
    }
  }, []);

  return { needsPermission, enabled, enable };
}
