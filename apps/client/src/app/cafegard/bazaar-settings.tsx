import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";
import { version as localVersion } from "../../../package.json";
import "./bazaar-settings.css";

type Update = "NEW_VERSION_AVAILABLE" | "NEW_VERSION_DOWNLOADED" | "NO_NEW_VERSION" | "UNKNOWN";
type Account = { signedIn: boolean };
const store = registerPlugin<{
  version(): Promise<{ name: string }>;
  status(): Promise<Account>;
  login(): Promise<Account>;
  checkUpdate(): Promise<{state: Update}>;
  open(options: {action: "contact" | "review" | "games" | "update" | "install" | "details"}): Promise<void>;
}>("BazaarStore");

export function BazaarSettings({ warn }: { warn: (message: string) => void }) {
  const native = Capacitor.isPluginAvailable("BazaarStore");
  const local = !Capacitor.isNativePlatform() && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const [gameVersion, setGameVersion] = useState(native ? "" : localVersion);
  const [signedIn, setSignedIn] = useState(false);
  const [version, setVersion] = useState<Update>("UNKNOWN");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!native) return;
    let current = true;
    void store.version().then(({ name }) => { if (current) setGameVersion(name); }).catch(() => {});
    function refresh() {
      if (document.hidden) return;
      void store.status().then(result => {
        if (current) setSignedIn(result.signedIn);
      }).catch(() => {});
      void store.checkUpdate().then(result => {
        if (current) setVersion(result.state);
      }).catch(() => {});
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => { current = false; document.removeEventListener("visibilitychange", refresh); };
  }, [native]);

  async function run(action: "login" | "version" | "contact" | "review" | "games") {
    if (!native) {
      if (action === "contact") {
        window.location.href = "mailto:contact@useffarahmand.com?subject=Cafe%20Hopping";
      } else {
        warn("این گزینه در نسخهٔ اندروید فعال است");
      }
      return;
    }
    setBusy(true);
    try {
      if (action === "login") {
        const account = await store.login();
        setSignedIn(account.signedIn);
        if (!account.signedIn) warn("ورود انجام نشد");
      } else if (action === "version") {
        if (version === "NO_NEW_VERSION") warn("بازی به‌روز است");
        else await store.open({ action: version === "NEW_VERSION_DOWNLOADED" ? "install"
          : version === "NEW_VERSION_AVAILABLE" ? "update" : "details" });
      } else await store.open({ action });
    } catch {
      warn(action === "contact" ? "برنامهٔ ایمیل در دسترس نیست" : "بازار را نصب یا به‌روز کنید");
    } finally { setBusy(false); }
  }
  if (!native && !local) return null;
  return <section className="bazaar-settings" aria-label="خدمات بازار">
    <button disabled={busy || signedIn} onClick={() => run("login")}><i aria-hidden="true" />{signedIn ? "✓ متصل" : "ورود با بازار"}</button>
    <button disabled={busy} onClick={() => run("version")}>
      <i aria-hidden="true" />{version === "NEW_VERSION_DOWNLOADED" ? "نصب نسخه" :
        version === "NEW_VERSION_AVAILABLE" ? "نسخه جدید" : "به‌روزرسانی"}
    </button>
    <button disabled={busy} onClick={() => run("review")}><i aria-hidden="true" />امتیاز و نظر</button>
    <button disabled={busy} onClick={() => run("games")}><i aria-hidden="true" />سایر بازی‌ها</button>
    <button disabled={busy} onClick={() => run("contact")}><i aria-hidden="true" />ارتباط با سازنده</button>
    {gameVersion && <small>نسخه <bdi dir="ltr">{gameVersion.replace(/[0-9]/g, digit => "۰۱۲۳۴۵۶۷۸۹".charAt(Number(digit)))}</bdi></small>}
  </section>;
}
