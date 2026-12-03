import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AxiosError } from 'axios';
import { parseApiError, resolveApiBaseUrl } from '@/services/api';

// 1. Production build with configured HTTPS backend URL strips trailing slashes cleanly
const prodConfigured = resolveApiBaseUrl({
  viteApiBaseUrl: 'https://vectiq-backend-production.up.railway.app///',
  isProd: true,
});
assert.equal(prodConfigured.baseUrl, 'https://vectiq-backend-production.up.railway.app');
assert.equal(prodConfigured.isMissingProdConfig, false);

// 2. Production build without VITE_API_BASE_URL must NEVER silently fall back to localhost:8000
const prodMissing = resolveApiBaseUrl({
  viteApiBaseUrl: '',
  isProd: true,
});
assert.equal(prodMissing.baseUrl, '');
assert.equal(prodMissing.isMissingProdConfig, true);

// 3. Local dev without VITE_API_BASE_URL defaults cleanly to http://localhost:8000
const devDefault = resolveApiBaseUrl({
  viteApiBaseUrl: undefined,
  isProd: false,
});
assert.equal(devDefault.baseUrl, 'http://localhost:8000');
assert.equal(devDefault.isMissingProdConfig, false);

// 4. Optional runtime override supersedes build-time URL
const runtimeOverride = resolveApiBaseUrl({
  viteApiBaseUrl: 'https://old-backend.up.railway.app',
  runtimeApiBaseUrl: 'https://new-backend.up.railway.app/',
  isProd: true,
});
assert.equal(runtimeOverride.baseUrl, 'https://new-backend.up.railway.app');
assert.equal(runtimeOverride.isMissingProdConfig, false);

// 5. Missing prod API config surfaces explicit client-side diagnostic error instead of fake network hang
const parsedMissing = parseApiError(
  new AxiosError(
    'Backend API URL is not configured for production (VITE_API_BASE_URL is unset).',
    'ERR_MISSING_API_CONFIG'
  )
);
assert.equal(parsedMissing.code, 'MISSING_API_CONFIG');
assert.equal(parsedMissing.isNetworkError, true);
assert.match(parsedMissing.message, /VITE_API_BASE_URL/);

// 6. Validate Railway frontend Dockerfile, nginx SPA fallback, .dockerignore, railway.json & .env.example
const frontendDir = fs.existsSync(path.join(process.cwd(), 'package.json'))
  ? process.cwd()
  : path.resolve(__dirname, '..');

const feRailway = JSON.parse(
  fs.readFileSync(path.join(frontendDir, 'railway.json'), 'utf8')
) as { build: { builder: string }; deploy: { healthcheckPath: string } };
assert.equal(feRailway.build.builder, 'DOCKERFILE');
assert.equal(feRailway.deploy.healthcheckPath, '/');

const feDockerfile = fs.readFileSync(path.join(frontendDir, 'Dockerfile'), 'utf8');
assert.ok(feDockerfile.includes('ARG VITE_API_BASE_URL'));
assert.ok(feDockerfile.includes('npm run build'));
assert.ok(feDockerfile.includes('nginx.conf.template'));

const feNginx = fs.readFileSync(path.join(frontendDir, 'nginx.conf.template'), 'utf8');
assert.ok(feNginx.includes('listen 0.0.0.0:${PORT};'));
assert.ok(feNginx.includes('try_files $uri $uri/ /index.html;'));

const feDockerignore = fs.readFileSync(path.join(frontendDir, '.dockerignore'), 'utf8');
assert.ok(feDockerignore.includes('.env'));
assert.ok(feDockerignore.includes('node_modules/'));

const feEnvExample = fs.readFileSync(path.join(frontendDir, '.env.example'), 'utf8');
assert.ok(feEnvExample.includes('VITE_API_BASE_URL='));

console.log('PASSED: Production API URL & Railway config checks (6/6)');
