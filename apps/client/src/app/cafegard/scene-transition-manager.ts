export type SceneTransitionOptions = Readonly<{
  halfDurationMs?: number;
  reducedMotion?: () => boolean;
}>;

/** Fade a fixed overlay so the scene itself never needs per-frame filtering. */
export class SceneTransitionManager {
  private readonly halfDuration: number;
  private readonly reducedMotion: () => boolean;
  private readonly running = new Set<Animation>();
  private busy = false;
  private disposed = false;

  constructor(
    private readonly scene: HTMLElement,
    private readonly overlay: HTMLElement,
    options: SceneTransitionOptions = {},
  ) {
    const duration = options.halfDurationMs ?? 140;
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError("Invalid scene transition duration");
    this.halfDuration = duration;
    this.reducedMotion = options.reducedMotion ?? (() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  get isTransitioning(): boolean {
    return this.busy;
  }

  /** Commits synchronously at the covered midpoint. Returns false if already busy or disposed. */
  async transitionTo(commit: () => void): Promise<boolean> {
    if (this.busy || this.disposed) return false;
    this.busy = true;
    const wasInert = this.scene.inert;
    this.scene.inert = true;
    try {
      if (this.reducedMotion() || typeof this.overlay.animate !== "function") {
        await Promise.resolve();
        if (this.disposed) return false;
        commit();
        return true;
      }

      const cover = this.fade(0, 1, "ease-in-out");
      await cover.finished;
      if (this.disposed) return false;

      commit();
      if (this.disposed) return false;
      const reveal = this.fade(1, 0, "ease-out");
      this.cancel(cover);
      await reveal.finished;
      return true;
    } catch (error) {
      if (this.disposed) return false;
      throw error;
    } finally {
      for (const animation of this.running) this.cancel(animation);
      this.scene.inert = wasInert;
      this.busy = false;
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const animation of this.running) this.cancel(animation);
  }

  private fade(from: number, to: number, easing: string): Animation {
    const animation = this.overlay.animate({ opacity: [from, to] }, { duration: this.halfDuration, easing, fill: "both" });
    this.running.add(animation);
    return animation;
  }

  private cancel(animation: Animation): void {
    animation.cancel();
    this.running.delete(animation);
  }
}
