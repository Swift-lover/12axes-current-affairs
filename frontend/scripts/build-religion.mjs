import { build } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../',import.meta.url));
export async function buildReport(outDir) {
  const bundle = await build({
    root, configFile:false, publicDir:false,
    esbuild:{jsx:'automatic'},
    build:{
      outDir, emptyOutDir:true, target:'esnext', cssCodeSplit:false,
      rollupOptions:{input:root+'scripts/religion-report.jsx'}
    }
  });
  const entry = bundle.output.find(x=>x.isEntry);
  const fonts = bundle.output.find(x=>x.fileName.endsWith('.css'));
  return '<link rel="stylesheet" href="/'+fonts.fileName+'"><script type="module" src="/'+entry.fileName+'"></script>';
}
