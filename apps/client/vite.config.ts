import { cpSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const publicDir = fileURLToPath(new URL("./public", import.meta.url));

// Keep the Next.js editor and legacy Color Sort assets out of Capacitor.
// Include whole dynamic families (city tickets, glass sets and settings).
function includeAndroidAsset(source: string) {
  const path = relative(publicDir, source).split(sep).join("/");
  return !/^assets\/cafegard\/(?:face-(?:approval|celebrate|oops)|hand|icon|lobby|splash|tehran(?:-barista)?)\.png$/.test(path)
    && !/^assets\/cafegard\/scenes\/(?:map|map-phone|map-pin|nav-map|order-ticket|coin-panel|coin-banner|coins-[1-4]|result-(?:next|plus|retry)|(?:win|loss)(?:-phone)?|shop|shop-phone)\.webp$/.test(path)
    && !/^assets\/cafegard\/ui\/(?:counter|order|paper|travel|velvet|wood)\.webp$/.test(path)
    && !/^assets\/home\/color-sort\/(?:board-frame\.png|sharbat-kitchen\.jpg|(?:garden-loop|garden-party|color-reveal|stage-win-[1-4])\.wav)$/.test(path);
}

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  esbuild: { jsx: "automatic" },
  build: { target: "chrome110", copyPublicDir: false },
  plugins: [{
    name: "cafe-android-assets",
    apply: "build",
    // Android supplies its own launcher icons.
    transformIndexHtml(html) {
      return html.replace(/<link rel="icon" href="\/assets\/cafegard\/icon.png">/, "");
    },
    writeBundle(options) {
      if (!options.dir) throw new Error("Missing Android web output directory");
      cpSync(publicDir, resolve(options.dir), { recursive: true, filter: includeAndroidAsset });
    },
  }],
});
