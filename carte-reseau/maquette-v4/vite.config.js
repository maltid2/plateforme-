import { viteSingleFile } from "vite-plugin-singlefile";
export default { plugins: [viteSingleFile()], build: { assetsInlineLimit: 1e9, outDir: "dist", chunkSizeWarningLimit: 1e6 }, logLevel: "warn" };
