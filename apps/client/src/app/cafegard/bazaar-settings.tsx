import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";
import "./bazaar-settings.css";

type Update = "NEW_VERSION_AVAILABLE" | "NEW_VERSION_DOWNLOADED" | "NO_NEW_VERSION" | "UNKNOWN";
type Account = { signedIn: boolean };
const store = registerPlugin<{
  status(): Promise<Account>;
  login(): Promise<Account>;
  checkUpdate(): Promise<{state: Update}>;
  open(options: {action: "contact" | "review" | "games" | "update" | "install" | "details"}): Promise<void>;
}>("BazaarStore");

export function BazaarSettings() {
  const native = Capacitor.isPluginAvailable("BazaarStore");
  const local = !Capacitor.isNativePlatform() && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const [signedIn, setSignedIn] = useState(false);
  const [version, setVersion] = useState<Update>("UNKNOWN");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!native) return;
    let current = true;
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
        setMessage("contact@useffarahmand.com");
        window.location.href = "mailto:contact@useffarahmand.com?subject=Cafe%20Hopping";
      } else {
        setMessage("این گزینه در نسخهٔ اندروید فعال است");
      }
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (action === "login") {
        const account = await store.login();
        setSignedIn(account.signedIn);
        setMessage(account.signedIn ? "ورود با بازار انجام شد" : "ورود انجام نشد");
      } else if (action === "version") {
        if (version === "NO_NEW_VERSION") setMessage("بازی به‌روز است");
        else await store.open({ action: version === "NEW_VERSION_DOWNLOADED" ? "install"
          : version === "NEW_VERSION_AVAILABLE" ? "update" : "details" });
      } else await store.open({ action });
    } catch {
      setMessage(action === "contact" ? "contact@useffarahmand.com" : "بازار را نصب یا به‌روز کنید");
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
    <span role="status">{message}</span>
  </section>;
}
