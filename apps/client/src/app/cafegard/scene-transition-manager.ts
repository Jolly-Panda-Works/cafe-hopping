export type SceneTransitionOptions = Readonly<{
  halfDurationMs?: number;
  peakFilter?: string;
  reducedMotion?: () => boolean;
}>;

/** Animates a scene layer and a separate, fixed effects overlay inside a clipped viewport. */
export class SceneTransitionManager {
  private readonly halfDuration: number;
  private readonly reducedMotion: () => boolean;
  private readonly peakFilter: string;
  private readonly running = new Set<Animation>();
  private busy = false;
  private disposed = false;

  constructor(
    private readonly scene: HTMLElement,
    private readonly overlay: HTMLElement,
    options: SceneTransitionOptions = {},
  ) {
    const duration = options.halfDurationMs ?? 230;
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError("Invalid scene transition duration");
    this.halfDuration = duration;
    this.peakFilter = options.peakFilter ?? "none";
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
      if (this.reducedMotion() || typeof this.scene.animate !== "function") {
        await Promise.resolve();
        if (this.disposed) return false;
        commit();
        return true;
      }

      const departing = this.play(this.scene, [
        { transform: "translate3d(0,0,0)", filter: "none" },
        { offset: .62, transform: "translate3d(38%,0,0) skewY(-2deg)", filter: this.peakFilter },
        { transform: "translate3d(109%,0,0) skewY(-7deg)", filter: this.peakFilter },
      ], "cubic-bezier(.58,.04,.86,.46)");
      const covering = this.play(this.overlay, [
        { opacity: 0, transform: "translate3d(-12%,0,0) scale(1.35,1)" },
        { opacity: 1, transform: "translate3d(0,0,0) scale(1.35,1)" },
      ], "cubic-bezier(.42,0,.66,1)");
      await Promise.all([departing.finished, covering.finished]);
      if (this.disposed) return false;

      commit();
      this.cancel(departing);
      this.cancel(covering);
      const arriving = this.play(this.scene, [
        { transform: "translate3d(-109%,0,0) skewY(-7deg)", filter: this.peakFilter },
        { offset: .34, transform: "translate3d(-35%,0,0) skewY(-2deg)", filter: this.peakFilter },
        { transform: "translate3d(0,0,0)", filter: "none" },
      ], "cubic-bezier(.16,.76,.22,1)");
      const clearing = this.play(this.overlay, [
        { opacity: 1, transform: "translate3d(0,0,0) scale(1.35,1)" },
        { opacity: 0, transform: "translate3d(12%,0,0) scale(1.35,1)" },
      ], "cubic-bezier(.22,.55,.42,1)");
      await Promise.all([arriving.finished, clearing.finished]);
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

  private play(element: HTMLElement, frames: Keyframe[], easing: string): Animation {
    const animation = element.animate(frames, { duration: this.halfDuration, easing, fill: "both" });
    this.running.add(animation);
    return animation;
  }

  private cancel(animation: Animation): void {
    animation.cancel();
    this.running.delete(animation);
  }
}
