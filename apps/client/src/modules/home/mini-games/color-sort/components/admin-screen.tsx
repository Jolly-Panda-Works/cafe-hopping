"use client";

import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/shared/ui/atoms/button";
import { Input } from "@/shared/ui/atoms/input";
import { Label } from "@/shared/ui/atoms/label";
import { ModulePage } from "@/shared/ui/organisms/module-page";

import type { Stage } from "../api/dto";
import { listColorSortStages, loginStageAdmin, logoutStageAdmin, StageAdminError } from "../api/service";
import { colorSortModule } from "../module";
import { StageEditor } from "./stage-editor";

export function ColorSortAdminScreen() {
  const [stages, setStages] = useState<Stage[] | null>(null);
  const [key, setKey] = useState("");
  const [checking, setChecking] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listColorSortStages(controller.signal).then(result => {
      if (!controller.signal.aborted) setStages(result);
    }).catch(() => undefined).finally(() => {
      if (!controller.signal.aborted) setChecking(false);
    });
    return () => controller.abort();
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await loginStageAdmin(key);
      setKey("");
      setStages(await listColorSortStages());
    } catch (reason) {
      setError(reason instanceof StageAdminError ? reason.message : "ورود به مدیریت مراحل انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    await logoutStageAdmin();
    setStages(null);
  }

  return (
    <ModulePage module={{ ...colorSortModule, title: "مدیریت مرحله‌های شربت‌خانه", path: `${colorSortModule.path}/admin` }}>
      {checking ? <p role="status">در حال بررسی ورود…</p> : stages ? (
        <StageEditor initialStages={stages} logout={logout} />
      ) : (
        <form className="grid w-full max-w-sm gap-4 self-center rounded-2xl border border-border bg-card p-5" onSubmit={login}>
          <div className="grid gap-2">
            <Label htmlFor="color-sort-admin-key">کلید مدیریت</Label>
            <Input id="color-sort-admin-key" type="password" autoComplete="current-password" value={key} onChange={event => setKey(event.target.value)} required />
          </div>
          <Button type="submit" disabled={pending || !key}>{pending ? "در حال ورود…" : "ورود"}</Button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>
      )}
    </ModulePage>
  );
}
