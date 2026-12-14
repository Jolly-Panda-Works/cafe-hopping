export type SceneTransitionOptions = Readonly<{
  halfDurationMs?: number;
  reducedMotion?: () => boolean;
}>;

/** Whip pan using compositor-friendly transforms and a shared streak layer. */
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
    const duration = options.halfDurationMs ?? 165;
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
      if (this.reducedMotion() || !this.overlay.animate || !this.scene.animate) {
        await Promise.resolve();
        if (this.disposed) return false;
        commit();
        return true;
      }

      const outgoing = this.pan(false);
      await Promise.all(outgoing.map(animation => animation.finished));
      if (this.disposed) return false;

      commit();
      if (this.disposed) return false;
      const incoming = this.pan(true);
      for (const animation of outgoing) this.cancel(animation);
      await Promise.all(incoming.map(animation => animation.finished));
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

  private pan(entering: boolean): Animation[] {
    const options: KeyframeAnimationOptions = {
      duration: this.halfDuration,
      easing: entering ? "cubic-bezier(.15,.65,.32,1)" : "cubic-bezier(.68,0,.85,.35)",
      fill: "both",
    };
    const rest = "translate3d(0,0,0) skewY(0deg)";
    const edge = (x: number) => "translate3d(" + x + "%,0,0) skewY(-4deg)";
    const scene = this.scene.animate({
      transform: entering ? [edge(-101), rest] : [rest, edge(101)],
    }, options);
    this.running.add(scene);

    const center = "translate3d(0,0,0) scaleX(1.16)";
    const streaks = this.overlay.animate({
      transform: entering
        ? [center, "translate3d(8%,0,0) scaleX(1.16)"]
        : ["translate3d(-8%,0,0) scaleX(1.16)", center],
      opacity: entering ? [1, 0] : [0, 1],
    }, options);
    this.running.add(streaks);
    return [scene, streaks];
  }

  private cancel(animation: Animation): void {
    animation.cancel();
    this.running.delete(animation);
  }
}
