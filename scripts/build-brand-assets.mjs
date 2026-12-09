// Regenerates logo variants from assets/brand/logo-source.jpg (white + red wordmark on black).
//   node scripts/build-brand-assets.mjs
import sharp from "sharp";

const SOURCE = "assets/brand/logo-source.jpg";

/** Black background → transparent; optionally recolour the white parts (red is kept). */
async function keyOutBlack(recolourWhite) {
  const { data, info } = await sharp(SOURCE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const alpha = Math.max(r, g, b);
    if (alpha < 24) continue;
    const isRed = r > 120 && r > g * 1.8 && r > b * 1.8;
    const k = 255 / alpha;
    let [nr, ng, nb] = [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k)];
    if (!isRed && recolourWhite) [nr, ng, nb] = recolourWhite;
    out[j] = nr;
    out[j + 1] = ng;
    out[j + 2] = nb;
    out[j + 3] = alpha;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 1 });
}

const onDark = await keyOutBlack(null);
await onDark.clone().resize({ width: 800 }).png().toFile("public/brand/logo-on-dark.png");

const onLight = await keyOutBlack([17, 17, 17]);
await onLight.clone().resize({ width: 800 }).png().toFile("public/brand/logo-on-light.png");

const meta = await sharp("public/brand/logo-on-dark.png").metadata();
console.log(`logo: ${meta.width}×${meta.height}`);

// Favicons: full wordmark on black, padded square.
async function square(size, file) {
  const inner = Math.round(size * 0.9);
  const pad = Math.floor((size - inner) / 2);
  const trimmed = await sharp(SOURCE).trim({ threshold: 30 }).toBuffer();
  await sharp(trimmed)
    .resize(inner, inner, { fit: "contain", background: "#000" })
    .extend({ top: pad, bottom: size - inner - pad, left: pad, right: size - inner - pad, background: "#000" })
    .png()
    .toFile(file);
}

await square(512, "src/app/icon.png");
await square(180, "src/app/apple-icon.png");
console.log("icons written");
