import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');
const outFile = path.join(frontendRoot, '.tmp-completion-audit.cjs');

const testEntries = ['completionAudit.test.tsx', 'responsiveAudit.test.tsx'];

let exitCode = 0;
try {
  for (const entryName of testEntries) {
    await esbuild.build({
      entryPoints: [path.join(frontendRoot, 'tests', entryName)],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      outfile: outFile,
      alias: { '@': path.join(frontendRoot, 'src') },
      define: {
        'import.meta.env.PROD': 'false',
        'import.meta.env.VITE_API_BASE_URL': '""',
        'import.meta.env': '{"PROD":false,"VITE_API_BASE_URL":""}',
      },
      plugins: [
        {
          name: 'ssr-plotly-stub',
          setup(build) {
            build.onResolve({ filter: /^(react-plotly\.js|plotly\.js)$/ }, (args) => ({
              path: args.path,
              namespace: 'ssr-plotly',
            }));
            build.onLoad({ filter: /.*/, namespace: 'ssr-plotly' }, () => ({
              contents: 'module.exports = { default: () => null };',
              loader: 'js',
            }));
          },
        },
      ],
      logLevel: 'silent',
    });

    const origError = console.error;
    console.error = (...args) => {
      if (typeof args[0] === 'string' && args[0].includes('useLayoutEffect')) return;
      origError(...args);
    };

    const require = createRequire(import.meta.url);
    delete require.cache[outFile];
    require(outFile);
  }
} catch (err) {
  console.error(err);
  exitCode = 1;
} finally {
  if (fs.existsSync(outFile)) {
    fs.unlinkSync(outFile);
  }
}

process.exit(exitCode);
