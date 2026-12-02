import React from 'react';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { StudioProvider } from '../src/context/StudioContext';
import { AppLayout } from '../src/layouts/AppLayout';
import { Button } from '../src/components/ui/Button';
import { SemanticSpacePlot } from '../src/components/charts/SemanticSpacePlot';
import { PlotlyChart } from '../src/components/charts/PlotlyChart';
import { OverviewPage } from '../src/pages/OverviewPage';
import { SemanticExplorerPage } from '../src/pages/SemanticExplorerPage';
import { VectorSteeringPage } from '../src/pages/VectorSteeringPage';
import { ComparisonLabPage } from '../src/pages/ComparisonLabPage';
import { EvaluationDashboardPage } from '../src/pages/EvaluationDashboardPage';
import { LandingPage } from '../src/pages/LandingPage';
import { ErrorAlert } from '../src/components/ui/ErrorAlert';
import { parseApiError } from '../src/services/api';
import { isWebGLAvailable } from '../src/utils/webgl';

const frontendRoot = fs.existsSync(path.join(process.cwd(), 'index.html'))
  ? process.cwd()
  : path.resolve(__dirname, '..');

function renderInApp(element: React.ReactElement, route = '/'): string {
  return ReactDOMServer.renderToStaticMarkup(
    <MemoryRouter initialEntries={[route]}>
      <StudioProvider>{element}</StudioProvider>
    </MemoryRouter>
  );
}

// 1. PWA Manifest, Icons & Mobile Metadata Audit (No unsafe offline ML SW)
{
  const html = fs.readFileSync(path.join(frontendRoot, 'index.html'), 'utf8');
  assert.ok(html.includes('viewport-fit=cover'), 'index.html missing viewport-fit=cover');
  assert.ok(html.includes('rel="manifest"'), 'index.html missing manifest link');
  assert.ok(html.includes('name="theme-color"'), 'index.html missing theme-color meta');
  assert.ok(html.includes('apple-mobile-web-app-capable'), 'index.html missing iOS web-app meta');
  assert.ok(html.includes('/vectiq-icon.svg'), 'index.html missing vectiq-icon.svg');

  const manifestRaw = fs.readFileSync(
    path.join(frontendRoot, 'public', 'manifest.webmanifest'),
    'utf8'
  );
  const manifest = JSON.parse(manifestRaw) as {
    name: string;
    short_name: string;
    display: string;
    icons: Array<{ src: string; type: string }>;
  };
  assert.equal(manifest.short_name, 'VectiQ');
  assert.equal(manifest.display, 'standalone');
  assert.ok(
    manifest.icons.some((icon) => icon.src === '/vectiq-icon.svg'),
    'Manifest must reference /vectiq-icon.svg'
  );
  assert.ok(
    fs.existsSync(path.join(frontendRoot, 'public', 'vectiq-icon.svg')),
    'vectiq-icon.svg must exist in public/'
  );

  const css = fs.readFileSync(path.join(frontendRoot, 'src', 'index.css'), 'utf8');
  assert.ok(css.includes('overflow-x: clip'), 'index.css must clip root horizontal overflow safely');
  assert.ok(
    !html.includes('serviceWorker') &&
      !fs.existsSync(path.join(frontendRoot, 'public', 'sw.js')),
    'Do not register fake offline ML service worker'
  );
}

// 2. Touch Target Sizing & Mobile Drawer Navigation
{
  const smBtn = ReactDOMServer.renderToStaticMarkup(<Button size="sm">Tap</Button>);
  assert.ok(smBtn.includes('min-h-[44px]'), 'Mobile sm Button must guarantee 44px touch height');

  const layoutHtml = renderInApp(
    <AppLayout>
      <div>Child Content</div>
    </AppLayout>,
    '/overview'
  );
  assert.ok(
    layoutHtml.includes('aria-label="Open navigation menu"') &&
      layoutHtml.includes('min-w-[44px] min-h-[44px]'),
    'App header hamburger must expose >= 44x44 mobile touch target'
  );
  assert.ok(layoutHtml.includes('overflow-x-clip'), 'AppLayout must clip horizontal overflow');

  const landingHtml = renderInApp(<LandingPage />, '/');
  assert.ok(
    landingHtml.includes('aria-label="Toggle navigation menu"') &&
      landingHtml.includes('min-w-[44px] min-h-[44px]'),
    'Landing mobile menu toggle must expose >= 44x44 touch target'
  );
}

// 3. WebGL Capability Detection & Touch Scroll-Safe Controls
{
  assert.equal(isWebGLAvailable(), true, 'SSR default WebGL check must be non-throwing true');

  const g = globalThis as unknown as {
    window?: unknown;
    document?: { createElement?: (tag: string) => unknown };
  };
  const prevWin = g.window;
  const prevDoc = g.document;
  try {
    g.window = {};
    g.document = { createElement: () => ({ getContext: () => null }) };
    assert.equal(isWebGLAvailable(), false, 'Missing WebGL context must cleanly return false');
  } finally {
    if (prevWin === undefined) delete g.window;
    else g.window = prevWin;
    if (prevDoc === undefined) delete g.document;
    else g.document = prevDoc;
  }

  const sampleMap = {
    points: [
      {
        id: 'corp_001',
        text: 'Product launch succeeded smoothly.',
        category: 'business',
        coordinates: { x: 1.0, y: 2.0, z: 3.0 },
        concept_scores: { positive_sentiment: 0.4, technical_tone: 0.1, formal_tone: 0.2 },
        emotion_label: 'joy' as const,
        emotion_confidence: 0.85,
        sentiment_label: 'positive' as const,
      },
    ],
    clusters: [{ id: 'business', label: 'Business', count: 1, color: '#1B2E4B' }],
    total_points: 1,
    filtered_points: 1,
  };

  const plotHtml = renderInApp(
    <SemanticSpacePlot mode="3d" semanticMap={sampleMap} colorBy="emotion" />
  );
  assert.ok(plotHtml.includes('Touch: Pan/Orbit'), 'Plot must include touch interaction toggle');
  assert.ok(plotHtml.includes('flex-wrap max-w-full'), 'Graph view toggle must wrap safely on 320px');

  const lockedPlotHtml = ReactDOMServer.renderToStaticMarkup(
    <PlotlyChart data={[]} touchScrollSafe={true} />
  );
  assert.ok(
    lockedPlotHtml.includes('touch-pan-y'),
    'Locked touchScrollSafe PlotlyChart must allow vertical page scrolling'
  );
}

// 4. All Major Pages Render Responsive Breakpoints Cleanly + Zero Developer Status UI
{
  const forbiddenDevStrings = [
    'Backend Connected',
    'Backend Connection Status',
    'Model Online',
    'Model Loaded',
    'UMAP Fitted',
    'API Version',
    'API Ready',
    'API Offline',
    'Checking API',
    'Simple Mode',
    'Research Mode',
    'http://localhost',
    'http://127.0.0.1',
    '/api/v1/',
  ];

  const assertNoDevStatusUI = (label: string, html: string) => {
    for (const token of forbiddenDevStrings) {
      assert.ok(
        !html.includes(token),
        `${label} must not expose developer-level status token: ${token}`
      );
    }
  };

  const overviewHtml = renderInApp(<OverviewPage />, '/overview');
  assert.ok(overviewHtml.includes('VectiQ'), 'OverviewPage must render cleanly');
  assertNoDevStatusUI('OverviewPage', overviewHtml);

  const appShellHtml = renderInApp(
    <AppLayout>
      <div>Workspace</div>
    </AppLayout>,
    '/overview'
  );
  assertNoDevStatusUI('AppLayout/Header/Sidebar', appShellHtml);

  const explorerHtml = renderInApp(<SemanticExplorerPage />, '/explorer');
  assert.ok(
    explorerHtml.includes('h-[340px] sm:h-[440px] lg:h-[500px]') ||
      explorerHtml.includes('Semantic Embedding Space'),
    'SemanticExplorerPage must render responsive map container'
  );
  assertNoDevStatusUI('SemanticExplorerPage', explorerHtml);

  const steeringHtml = renderInApp(<VectorSteeringPage />, '/steering');
  assert.ok(
    steeringHtml.includes('Operation A') && steeringHtml.includes('Operation B'),
    'VectorSteeringPage must render Operation A & Operation B cleanly'
  );
  assertNoDevStatusUI('VectorSteeringPage', steeringHtml);

  const compareHtml = renderInApp(<ComparisonLabPage />, '/comparison');
  assert.ok(compareHtml.includes('flex-wrap rounded-xl'), 'ComparisonLab mode tabs must wrap cleanly');
  assertNoDevStatusUI('ComparisonLabPage', compareHtml);

  const evalHtml = renderInApp(<EvaluationDashboardPage />, '/evaluation');
  assert.ok(
    evalHtml.includes('Scientific Evaluation Dashboard') &&
      evalHtml.includes('Steering Effectiveness Sweep Configuration'),
    'EvaluationDashboardPage must render cleanly'
  );
  assertNoDevStatusUI('EvaluationDashboardPage', evalHtml);

  // Friendly user-facing error handling without URL or stack trace exposure
  const fakeNetworkErr = {
    isAxiosError: true,
    code: 'ERR_NETWORK',
    message: 'Network Error',
  };
  const parsedErr = parseApiError(fakeNetworkErr);
  assert.equal(parsedErr.isNetworkError, true);
  assert.ok(!parsedErr.message.includes('localhost') && !parsedErr.message.includes('127.0.0.1'));
  const alertHtml = ReactDOMServer.renderToStaticMarkup(
    <ErrorAlert error={parsedErr} onRetry={() => {}} />
  );
  assert.ok(alertHtml.includes('Unable to Connect') && alertHtml.includes('Retry'));
  assertNoDevStatusUI('ErrorAlert', alertHtml);
}

console.log('ALL 5 FRONTEND RESPONSIVE, PWA & CLEAN UI AUDIT TEST SUITES PASSED');
