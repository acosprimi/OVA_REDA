import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(), tailwindcss(),
    {
      name: 'verify-2d-entry',
      generateBundle(_, bundle) {
        const visited = new Set<string>();
        const verify = (file: string) => {
          if (visited.has(file)) return;
          visited.add(file);
          const chunk = bundle[file];
          if (chunk?.type !== 'chunk') return;
          for (const id of Object.keys(chunk.modules)) {
            if (/\/node_modules\/three\/|\/src\/(?:engine|world)\/|\.glb(?:\?|$)/.test(id.split('\\').join('/'))) {
              this.error(`Dependencia 3D en la entrada educativa: ${id}`);
            }
          }
          chunk.imports.forEach(verify);
        };
        for (const chunk of Object.values(bundle)) if (chunk.type === 'chunk' && chunk.isEntry) verify(chunk.fileName);
        this.info('Entrada educativa verificada sin módulos de Three.js, físicas, mundo ni modelos.');
      },
    },
  ],
  base: './',
  build: { manifest: true },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
