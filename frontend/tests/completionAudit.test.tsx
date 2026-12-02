import React from 'react';
import assert from 'node:assert/strict';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { StudioProvider } from '../src/context/StudioContext';
import { EmotionTransformPanel } from '../src/components/EmotionTransformPanel';
import { MultiSentenceComparePanel } from '../src/components/MultiSentenceComparePanel';
import { VectorSteeringPage } from '../src/pages/VectorSteeringPage';
import { ComparisonLabPage } from '../src/pages/ComparisonLabPage';
import { EvaluationDashboardPage } from '../src/pages/EvaluationDashboardPage';
import type { HumanEmotionEvaluationSummary } from '../src/types/api';

function renderWithAppProviders(element: React.ReactElement, route = '/'): string {
  return ReactDOMServer.renderToStaticMarkup(
    <MemoryRouter initialEntries={[route]}>
      <StudioProvider>{element}</StudioProvider>
    </MemoryRouter>
  );
}

// Test 1: Operation B EmotionTransformPanel renders independently from Vector Steering
{
  const html = renderWithAppProviders(
    <EmotionTransformPanel text="I have to attend the meeting tomorrow." />
  );
  assert.ok(html.includes('Operation B'), 'Expected Operation B badge');
  assert.ok(html.includes('Not Vector Steering'), 'Expected explicit distinction from steering');
  assert.ok(
    html.includes('Emotion-Based Sentence Transformation'),
    'Expected transformation panel title'
  );
  assert.ok(
    html.includes('Rewrites sentence affect while auditing'),
    'Expected user-facing transform panel description'
  );
  assert.ok(!html.includes('/api/v1/'), 'Should not expose raw API path in transform panel');
  assert.ok(
    html.includes('Excited (GoEmotions: excitement)'),
    'Expected excited transform target option'
  );
  assert.ok(html.includes('Sadness'), 'Expected sadness transform target option');
  assert.ok(html.includes('Anger / Frustrated'), 'Expected anger transform target option');
}

// Test 2: VectorSteeringPage clearly separates Operation A (384D Steering) and Operation B (Sentence Rewrite)
{
  const html = renderWithAppProviders(<VectorSteeringPage />, '/steering');
  assert.ok(
    html.includes('Operation A') && html.includes('384D Vector Steering'),
    'Expected Operation A 384D Vector Steering header'
  );
  assert.ok(
    html.includes('Operation B') && html.includes('Emotion-Based Sentence Transformation'),
    'Expected Operation B panel on VectorSteeringPage'
  );
  assert.ok(
    html.includes('Steers the 384D vector representation along a concept axis without rewriting text'),
    'Expected clean user-facing steering description'
  );
  assert.ok(
    !html.includes('/api/v1/') && !html.includes('http://localhost') && !html.includes('API Ready'),
    'VectorSteeringPage must not expose developer endpoint or status UI'
  );
}

// Test 3: MultiSentenceComparePanel & ComparisonLabPage mode switcher render cleanly
{
  const panelHtml = renderWithAppProviders(<MultiSentenceComparePanel semanticMap={null} />);
  assert.ok(
    panelHtml.includes('Multi-Sentence 384D Similarity Comparison'),
    'Expected MultiSentenceComparePanel heading'
  );
  assert.ok(
    panelHtml.includes('Compares 2–6 sentences via 384D embeddings'),
    'Expected user-facing compare description'
  );
  assert.ok(
    !panelHtml.includes('/api/v1/'),
    'MultiSentenceComparePanel must not expose raw API endpoint path'
  );
  assert.ok(
    panelHtml.includes('Preset: Identical'),
    'Expected quick preset for identical sentences'
  );
  assert.ok(
    panelHtml.includes('Preset: Unrelated'),
    'Expected quick preset for unrelated sentences'
  );

  const pageHtml = renderWithAppProviders(<ComparisonLabPage />, '/comparison');
  assert.ok(pageHtml.includes('Comparison Mode'), 'Expected Comparison Mode switcher card');
  assert.ok(pageHtml.includes('Original vs. Steered'), 'Expected Original vs. Steered tab');
  assert.ok(
    pageHtml.includes('Multi-Sentence 384D Compare'),
    'Expected Multi-Sentence 384D Compare tab'
  );
}

// Test 4: EvaluationDashboardPage insufficient-sample guard when confirmed_ground_truth_count === 0
{
  const emptySummary: HumanEmotionEvaluationSummary = {
    total_records: 5,
    confirmed_ground_truth_count: 0,
    confirmed_count: 0,
    corrected_count: 0,
    excluded_uncertain_count: 2,
    excluded_unreviewed_count: 3,
    mixed_distribution_count: 0,
    single_emotion_count: 0,
    dominant_top1_agreement: 0,
    multilabel_target_coverage: 0,
    mean_soft_distribution_overlap: 0,
    sentiment_evaluated_count: 0,
    sentiment_accuracy: null,
    methodology: 'Evaluates unmodified classifier predictions against confirmed human distributions.',
    limitations: 'No confirmed records yet.',
    records: [],
  };

  const html = renderWithAppProviders(
    <EvaluationDashboardPage initialHumanSummary={emptySummary} />,
    '/evaluation'
  );
  assert.ok(
    html.includes('Insufficient Confirmed Ground-Truth Samples (N = 0)'),
    'Expected N=0 insufficient sample alert'
  );
  assert.ok(
    html.includes('Sentiment Ground-Truth Accuracy'),
    'Expected sentiment ground-truth accuracy card'
  );
  assert.ok(html.includes('Refresh'), 'Expected human eval summary Refresh button');
}

// Test 5: EvaluationDashboardPage small-sample caution + sentiment accuracy display when confirmed > 0
{
  const smallSummary: HumanEmotionEvaluationSummary = {
    total_records: 4,
    confirmed_ground_truth_count: 2,
    confirmed_count: 1,
    corrected_count: 1,
    excluded_uncertain_count: 1,
    excluded_unreviewed_count: 1,
    mixed_distribution_count: 1,
    single_emotion_count: 1,
    dominant_top1_agreement: 0.5,
    multilabel_target_coverage: 1.0,
    mean_soft_distribution_overlap: 0.725,
    sentiment_evaluated_count: 2,
    sentiment_accuracy: 0.5,
    methodology: 'Evaluates unmodified classifier predictions against confirmed human distributions.',
    limitations: 'Small sample size.',
    records: [],
  };

  const html = renderWithAppProviders(
    <EvaluationDashboardPage initialHumanSummary={smallSummary} />,
    '/evaluation'
  );
  assert.ok(html.includes('Small Sample Caution (N = 2)'), 'Expected N=2 small sample warning');
  assert.ok(html.includes('50.0%'), 'Expected computed 50.0% agreement and sentiment accuracy');
  assert.ok(html.includes('2 polarity-evaluated'), 'Expected 2 polarity-evaluated subtitle');
}

console.log('ALL 5 FRONTEND COMPLETION AUDIT TEST SUITES PASSED');
