"use client";

import { openPanel } from "./panel-motion";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type Tone = "gold" | "teal" | "red";
type IconName = "home" | "map" | "shop" | "play" | "back" | "next" | "sound" | "mute" | "gear" | "lock" | "tick" | "plus" | "restart" | "motion";

const icons: Record<IconName, ReactNode> = {
  home: <path d="m3 11 9-8 9 8v9h-6v-6H9v6H3z" />,
  map: <><path d="M12 21c-3-4-7-8-7-12a7 7 0 0 1 14 0c0 4-4 8-7 12z" /><circle cx="12" cy="9" r="2" /></>,
  shop: <><path d="M5 8h14l2 13H3z" /><path d="M8 9V6a4 4 0 0 1 8 0v3" /></>,
  play: <path d="m8 4 13 8-13 8z" fill="currentColor" />,
  back: <path d="m14 5-7 7 7 7" />,
  next: <path d="m9 5 7 7-7 7" />,
  sound: <><path d="M4 10v4h4l5 4V6l-5 4z" /><path d="M16 9a5 5 0 0 1 0 6m2-8a8 8 0 0 1 0 10" /></>,
  mute: <><path d="M4 10v4h4l5 4V6l-5 4z" /><path d="m16 10 5 5m0-5-5 5" /></>,
  gear: <><path d="m10 3-.8 2.4-2 .9-2.2-1.1-2 2 1.1 2.2-.9 2L1 12l.7 2.7 2.4.4.9 1.8-1 2.3 2 2 2.5-1 2 .8.6 2h2.8l.7-2.4 2-.8 2.1 1 2-2-1-2.2.9-2 2.3-.6V11l-2.4-.7-.8-2 1.1-2.2-2-2-2.2 1.1-2-.9L14 3z" /><circle cx="12" cy="12.5" r="3" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>,
  tick: <path d="m5 12 4 4L19 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  restart: <><path d="M5 8a8 8 0 1 1-1 7M5 3v5h5" /></>,
  motion: <path d="M3 8h18M6 12h12m-9 4h6" />,
};

export function Icon({ name }: { name: IconName }) {
  return <svg className="cafe-icon" data-icon={name} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}

export function DecorButton({ tone = "gold", icon, className = "", children, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; icon?: IconName }) {
  return (
    <button type="button" className={`decor-button decor-${tone} ${className}`} {...props}>
      {icon && <Icon name={icon} />}
      {children && <span>{children}</span>}
    </button>
  );
}

export function Panel({ tone = "wood", className = "", children }:
  { tone?: "wood" | "paper" | "velvet"; className?: string; children: ReactNode }) {
  return <div className={`decor-panel panel-${tone} ${className}`}>{children}</div>;
}

export function Title({ children }: { children: ReactNode }) {
  return <h1 className="cafe-title"><span>{children}</span></h1>;
}

export function Modal({ title, tone, dismiss, children, className = "" }: {
  title: string; tone?: "wood" | "paper" | "velvet"; dismiss?: () => void; children: ReactNode; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    const animation = openPanel(node);
    return () => { animation?.cancel(); node.close(); };
  }, []);
  return (
    <dialog
      className={`cafe-dialog ${className}`} ref={dialog} aria-labelledby="cafe-dialog-title"
      onCancel={event => { event.preventDefault(); dismiss?.(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss?.(); }}
    >
      <Panel tone={tone}>
        <h2 id="cafe-dialog-title">{title}</h2>
        {children}
      </Panel>
    </dialog>
  );
}

export function WarningPopup({ message, language, dismiss, action }: {
  message: string; language: string; dismiss: () => void;
  action?: { label: string; onClick: () => void };
}) {
  const fa = language === "fa";
  return (
    <Modal title={fa ? "هشدار" : "Warning"} className="cafe-warning" tone="velvet" dismiss={dismiss}>
      <span className="warning-divider" aria-hidden="true">✤</span>
      <p role="alert">{message}</p>
      <DecorButton onClick={action?.onClick ?? dismiss} autoFocus>{action?.label ?? (fa ? "متوجه شدم" : "OK")}</DecorButton>
      {action && <button type="button" className="warning-close" aria-label={fa ? "بستن" : "Close"} onClick={dismiss}>×</button>}
    </Modal>
  );
}
