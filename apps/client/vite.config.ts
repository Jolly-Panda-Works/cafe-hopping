import sharp from "sharp";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { cpSync, readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const publicDir = fileURLToPath(new URL("./public", import.meta.url));

// Keep the Next.js editor and legacy Color Sort assets out of Capacitor.
// Include whole dynamic families (city tickets, glass sets and settings).
function includeAndroidAsset(source: string) {
  const path = relative(publicDir, source).split(sep).join("/");
  return path !== "assets/cafegard/scenes/glass-showcase.png"
    && !/^assets\/cafegard\/(?:face-(?:approval|celebrate|oops)|hand|icon|lobby|splash|tehran(?:-barista)?)\.png$/.test(path)
    && !/^assets\/cafegard\/scenes\/(?:map|map-phone|map-pin|nav-map|order-ticket|coin-panel|coin-banner|coins-[1-4]|(?:win|loss)(?:-phone)?|shop|shop-phone)\.webp$/.test(path)
    && !/^assets\/cafegard\/ui\/(?:counter|order|paper|travel|velvet|wood)\.webp$/.test(path)
    && !/^assets\/home\/color-sort\/(?:board-frame\.png|sharbat-kitchen\.jpg|(?:garden-loop|garden-party|color-reveal|stage-win-[1-4])\.wav)$/.test(path);
}

// Only encode copied assets. Preserve sprite dimensions, transparency and dynamic URLs.
async function optimizeImages(dir: string) {
  const files = (await readdir(dir, { recursive: true })).filter(file => /\.(webp|png)$/.test(file));
  async function worker() {
    for (let file = files.pop(); file; file = files.pop()) {
      const path = resolve(dir, file);
      const input = await readFile(path);
      if (input.length < 32_768) continue;
      const image = sharp(input);
      const meta = await image.metadata();
      if ((meta.pages ?? 1) > 1) continue;
      const arrival = /arrival-[^/]+\.webp$/.test(file);
      if (arrival) image.resize(864, 864, { fit: "inside", withoutEnlargement: true });
      const output = await (meta.format === "png"
        ? image.png({ palette: true, quality: 95, effort: 5 })
        : image.webp({ quality: arrival ? 78 : 82, alphaQuality: 95, effort: 4 })).toBuffer();
      if (output.length < input.length * 0.9) await writeFile(path, output);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
}

export default defineConfig({
  define: {
    __CAFE_IMAGES__: JSON.stringify(readdirSync(publicDir, { recursive: true, encoding: "utf8" })
      .filter(file => /\.(webp|png)$/.test(file) && includeAndroidAsset(resolve(publicDir, file)))
      .map(file => "/" + file.split(sep).join("/"))),
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  esbuild: { jsx: "automatic" },
  build: { target: "chrome110", copyPublicDir: false },
  plugins: [{
    name: "cafe-android-assets",
    apply: "build",
    async writeBundle(options) {
      if (!options.dir) throw new Error("Missing Android web output directory");
      cpSync(publicDir, resolve(options.dir), { recursive: true, filter: includeAndroidAsset });
      await optimizeImages(resolve(options.dir, "assets"));
    },
  }],
});
