"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/shared/ui/atoms/button";
import { Label } from "@/shared/ui/atoms/label";
import { Select } from "@/shared/ui/atoms/select";

import { ColorSchema, VisibilitySchema, type Color, type Stage, type StageDraft, type Visibility } from "../api/dto";
import { listColorSortStages, saveColorSortStage, StageAdminError } from "../api/service";
import { capacity } from "../constants/capacity";
import { builtInLevelCount } from "../constants/catalog";

const palette = {
  apple: { label: "قرمز", paint: "#d52324" },
  pear: { label: "زرد", paint: "#efb92a" },
  grapes: { label: "بنفش", paint: "#9025ba" },
  lime: { label: "سبز", paint: "#65b321" },
  orange: { label: "نارنجی", paint: "#f16e19" },
  cyan: { label: "فیروزه‌ای", paint: "#00ebcf" },
  pink: { label: "صورتی", paint: "#ff329b" },
  blue: { label: "آبی", paint: "#267fda" },
} satisfies Record<Color, { label: string; paint: string }>;
const numbers = new Intl.NumberFormat("fa-IR");
const emptyDraft: StageDraft = { tubes: [[], [], [], [], []], visibility: "simple" };
const modelNames: Record<Visibility, string> = { simple: "ساده", "model-1": "مدل ۱" };
const layerIndexes = Array.from({ length: capacity }, (_, index) => index);
const signature = ({ tubes, visibility }: StageDraft) => JSON.stringify([tubes, visibility]);

export function StageEditor({ initialStages, logout }: { initialStages: Stage[]; logout: () => Promise<void> }) {
  const [stages, setStages] = useState(initialStages);
  const [saved, setSaved] = useState(initialStages[0]);
  const [draft, setDraft] = useState<StageDraft>(initialStages[0] ?? emptyDraft);
  const [selected, setSelected] = useState(0);
  const [autoSave, setAutoSave] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const activeSave = useRef(false);
  const lastAttempt = useRef("");
  const inspector = useRef<HTMLDivElement>(null);
  const dirty = signature(draft) !== signature(saved ?? emptyDraft);
  const colorCounts = new Map<Color, number>();
  for (const color of draft.tubes.flat()) colorCounts.set(color, (colorCounts.get(color) ?? 0) + 1);

  const save = useCallback(async (automatic: boolean) => {
    const attempt = signature(draft);
    if (!dirty || activeSave.current || (automatic && lastAttempt.current === attempt)) return;
    activeSave.current = true;
    lastAttempt.current = attempt;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const result = await saveColorSortStage(draft, saved);
      setSaved(result);
      setStages(items => [...items.filter(item => item.level !== result.level), result].sort((a, b) => a.level - b.level));
      setMessage(automatic ? "خودکار ذخیره شد." : "مرحله ذخیره شد.");
    } catch (reason) {
      setError(reason instanceof StageAdminError ? reason.message : "ذخیره انجام نشد. دوباره تلاش کن.");
    } finally {
      activeSave.current = false;
      setSaving(false);
    }
  }, [dirty, draft, saved]);

  useEffect(() => {
    if (!autoSave || !dirty || saving) return;
    const timer = window.setTimeout(() => void save(true), 1200);
    return () => window.clearTimeout(timer);
  }, [autoSave, dirty, save, saving]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function openStage(stage?: Stage) {
    lastAttempt.current = "";
    setSaved(stage);
    setDraft(stage ?? emptyDraft);
    setSelected(0);
    setMessage("");
    setError("");
  }

  function changeDraft(next: StageDraft) {
    lastAttempt.current = "";
    setDraft(next);
    setMessage("");
    setError("");
  }

  function updateColor(glass: number, layer: number, value: string) {
    const color = ColorSchema.safeParse(value);
    const tubes = draft.tubes.map((tube, index) => {
      if (index !== glass) return tube;
      const next = [...tube];
      if (!color.success) next.splice(layer, 1);
      else if (layer <= next.length) next[layer] = color.data;
      return next;
    });
    changeDraft({ ...draft, tubes });
  }

  function addGlass() {
    if (draft.tubes.length >= 10) return;
    setSelected(draft.tubes.length);
    changeDraft({ ...draft, tubes: [...draft.tubes, []] });
  }

  function removeGlass() {
    if (draft.tubes.length <= 3) return;
    const tubes = draft.tubes.filter((_, index) => index !== selected);
    setSelected(Math.min(selected, tubes.length - 1));
    changeDraft({ ...draft, tubes });
  }

  async function refresh() {
    setRefreshing(true);
    try {
      const fresh = await listColorSortStages();
      setStages(fresh);
      openStage(fresh.find(stage => stage.level === saved?.level));
    } catch (reason) {
      setError(reason instanceof StageAdminError ? reason.message : "فهرست مرحله‌ها تازه نشد.");
    } finally {
      setRefreshing(false);
    }
  }

  const stageTitle = saved ? `مرحلهٔ ${numbers.format(saved.level)}` : "مرحلهٔ تازه";
  const navigationLocked = dirty || saving || refreshing;
  const split = Math.ceil(draft.tubes.length / 2);
  const rows = [draft.tubes.slice(0, split), draft.tubes.slice(split)];

  return (
    <div className="grid min-h-0 gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => void save(false)} disabled={!dirty || saving}>ذخیرهٔ دستی</Button>
        <Button type="button" variant={autoSave ? "default" : "outline"} aria-pressed={autoSave} onClick={() => setAutoSave(value => !value)}>
          ذخیرهٔ خودکار
        </Button>
        {dirty && <Button type="button" variant="ghost" disabled={saving} onClick={() => openStage(saved)}>کنار گذاشتن تغییرات</Button>}
        <Button className="ms-auto" type="button" variant="outline" disabled={navigationLocked} onClick={() => void logout().catch(() => setError("خروج انجام نشد."))}>خروج</Button>
      </div>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {saving ? "در حال بررسی و ذخیره…" : refreshing ? "در حال دریافت مرحله‌ها…" : message || (dirty ? "تغییرات ذخیره‌نشده" : "")}
      </p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid min-w-0 items-start gap-4 sm:grid-cols-[minmax(7rem,1fr)_minmax(0,2.4fr)_minmax(9rem,1.3fr)] lg:grid-cols-[minmax(9rem,1fr)_minmax(0,3fr)_minmax(12rem,1.35fr)]">
        <aside aria-label="فهرست مرحله‌ها" className="grid gap-2 rounded-2xl border border-border bg-card p-3">
          <h2 className="font-bold">مرحله‌ها</h2>
          <Button type="button" variant="outline" disabled={navigationLocked} onClick={() => openStage()}>مرحلهٔ تازه</Button>
          <Button type="button" variant="ghost" disabled={navigationLocked} onClick={() => void refresh()}>تازه‌سازی فهرست</Button>
          <ol className="grid max-h-[55svh] gap-1 overflow-y-auto">
            {stages.map(stage => (
              <li key={stage.level}>
                <Button type="button" className="w-full justify-start" variant={stage.level === saved?.level ? "default" : "ghost"}
                  aria-current={stage.level === saved?.level ? "true" : undefined} disabled={navigationLocked} onClick={() => openStage(stage)}>
                  مرحلهٔ {numbers.format(stage.level)} · {modelNames[stage.visibility]}
                </Button>
              </li>
            ))}
          </ol>
        </aside>

        <section aria-label="چیدمان لیوان‌ها" className="grid min-w-0 gap-3 rounded-2xl border border-border bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">{stageTitle}</h2>
            <div className="flex items-center gap-2">
              <Label htmlFor="stage-visibility">مدل مرحله</Label>
              <Select id="stage-visibility" className="w-auto" value={draft.visibility}
                disabled={refreshing || (saved !== undefined && saved.level <= builtInLevelCount)} onChange={event => {
                  const visibility = VisibilitySchema.parse(event.target.value);
                  changeDraft({ ...draft, visibility });
                }}>
                {VisibilitySchema.options.map(model => <option key={model} value={model}>{modelNames[model]}</option>)}
              </Select>
            </div>
          </div>
          <div dir="ltr" className="grid gap-2 rounded-xl bg-muted p-3">
            {rows.map((row, rowIndex) => (
              <div key={rowIndex} className="flex justify-center gap-1">
                {row.map((tube, columnIndex) => {
                  const index = columnIndex + rowIndex * split;
                  return (
                    <Button key={index} type="button" variant={selected === index ? "outline" : "ghost"} aria-pressed={selected === index}
                      aria-label={`انتخاب لیوان ${numbers.format(index + 1)}`}
                      className="h-auto min-w-0 max-w-24 flex-1 flex-col gap-1 px-1 py-2" onClick={() => {
                        setSelected(index);
                        inspector.current?.querySelector(`[data-glass="${index}"]`)?.scrollIntoView({ block: "nearest" });
                      }}>
                      <span aria-hidden="true" className="relative block h-24 w-10 max-w-full bg-[url('/assets/home/color-sort/sharbat-glass.png')] bg-contain bg-center bg-no-repeat">
                        <span className="absolute inset-x-1 bottom-2.5 flex flex-col-reverse overflow-hidden rounded-b-lg">
                          {tube.map((color, layer) => <span key={layer} className="h-[17px] border-t border-white/40" style={{ backgroundColor: palette[color].paint }} />)}
                        </span>
                      </span>
                      <span>{numbers.format(index + 1)}</span>
                    </Button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={refreshing || draft.tubes.length >= 10} onClick={addGlass}>افزودن لیوان</Button>
            <Button type="button" variant="ghost" disabled={refreshing || draft.tubes.length <= 3} onClick={removeGlass}>حذف لیوان انتخاب‌شده</Button>
          </div>
          <ul aria-label="شمار لایه‌های هر رنگ" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {ColorSchema.options.map(color => (
              <li key={color} className={(colorCounts.get(color) ?? 0) % capacity ? "text-destructive" : "text-muted-foreground"}>
                {palette[color].label} {numbers.format(colorCounts.get(color) ?? 0)}
              </li>
            ))}
          </ul>
        </section>

        <aside aria-label="رنگ‌های داخل لیوان‌ها" className="grid min-w-0 gap-2 rounded-2xl border border-border bg-card p-3">
          <h2 className="font-bold">رنگ‌های لیوان‌ها</h2>
          <p className="text-sm text-muted-foreground">لایه‌ها از پایین به بالا وارد می‌شوند.</p>
          <div ref={inspector} className="grid max-h-[55svh] gap-2 overflow-y-auto pe-1">
            {draft.tubes.map((tube, index) => (
              <fieldset key={index} data-glass={index}
                className={`grid gap-1 rounded-xl border p-2 ${index === selected ? "border-primary" : "border-border"}`}>
                <legend className="px-1 text-sm font-bold">لیوان {numbers.format(index + 1)}</legend>
                {layerIndexes.map(layer => {
                  const id = `stage-glass-${index}-layer-${layer}`;
                  return (
                    <div className="grid gap-1" key={layer}>
                      <Label htmlFor={id}>لایهٔ {numbers.format(layer + 1)}</Label>
                      <Select id={id} value={tube[layer] ?? ""} disabled={refreshing || layer > tube.length}
                        onFocus={() => setSelected(index)} onChange={event => updateColor(index, layer, event.target.value)}>
                        <option value="">خالی</option>
                        {ColorSchema.options.map(color => <option key={color} value={color}>{palette[color].label}</option>)}
                      </Select>
                    </div>
                  );
                })}
              </fieldset>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
