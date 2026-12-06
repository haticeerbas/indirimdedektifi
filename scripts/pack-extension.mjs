// extension/ klasörünü public/indirim-dedektifi-eklenti.zip olarak paketler.
// Derlemeden önce otomatik çalışır (npm "prebuild" / "predev").
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import JSZip from "jszip";

const src = "extension";
const zip = new JSZip();
const folder = zip.folder("indirim-dedektifi-eklenti");
for (const name of await readdir(src)) folder.file(name, await readFile(join(src, name)));
await mkdir("public", { recursive: true });
await writeFile("public/indirim-dedektifi-eklenti.zip", await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log("[eklenti] public/indirim-dedektifi-eklenti.zip hazır");
