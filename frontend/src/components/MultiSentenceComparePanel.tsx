import React, { useMemo, useState } from 'react';
import { GitCompareArrows, Play, Plus, Trash2 } from 'lucide-react';
import { SemanticSpacePlot, type SpaceViewMode } from '@/components/charts';
import { ViewModeToggle } from '@/components/ViewModeToggle';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorAlert,
  Input,
  LoadingState,
  Select,
} from '@/components/ui';
import { compareSentences, parseApiError, type ParsedApiError } from '@/services';
import type {
  EmotionCategory,
  SemanticMapResponse,
  SentenceCompareResponse,
  SimilarityRelationshipLabel,
} from '@/types/api';
import { formatEmotionDisplay, sentimentVariant } from '@/utils/emotionDistribution';
import { formatCoordinates, formatNumber, formatPercent } from '@/utils/format';

function relationshipBadge(label: SimilarityRelationshipLabel): {
  text: string;
  variant: 'emerald' | 'cyan' | 'amber' | 'neutral' | 'rose';
} {
  switch (label) {
    case 'identical':
      return { text: 'Identical (100% Match)', variant: 'emerald' };
    case 'highly_similar':
      return { text: 'Highly Similar', variant: 'cyan' };
    case 'moderately_related':
      return { text: 'Moderately Related', variant: 'amber' };
    case 'loosely_related':
      return { text: 'Loosely Related', variant: 'neutral' };
    default:
      return { text: 'Unrelated / Divergent', variant: 'rose' };
  }
}

export interface MultiSentenceComparePanelProps {
  semanticMap?: SemanticMapResponse | null;
}

export const MultiSentenceComparePanel: React.FC<MultiSentenceComparePanelProps> = ({
  semanticMap,
}) => {
  const [sentences, setSentences] = useState<string[]>([
    'The engineering team deployed the update ahead of schedule.',
    'Our developers shipped the software release earlier than planned.',
  ]);
  const [topK, setTopK] = useState<number>(5);
  const [viewMode, setViewMode] = useState<SpaceViewMode>('2d');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [compareResult, setCompareResult] = useState<SentenceCompareResponse | null>(null);

  const handleSentenceChange = (idx: number, val: string) => {
    setSentences((prev) => prev.map((item, i) => (i === idx ? val : item)));
    if (validationError) setValidationError(null);
  };

  const handleAddSentence = () => {
    if (sentences.length >= 6) return;
    setSentences((prev) => [...prev, '']);
  };

  const handleRemoveSentence = (idx: number) => {
    if (sentences.length <= 2) return;
    setSentences((prev) => prev.filter((_, i) => i !== idx));
  };

  const runCompare = async (overrideTexts?: string[]) => {
    const rawList = overrideTexts ?? sentences;
    const cleaned = rawList.map((s) => s.trim());
    if (cleaned.length < 2) {
      setValidationError('Enter at least 2 sentences to compare.');
      return;
    }
    const emptyIdx = cleaned.findIndex((s) => !s);
    if (emptyIdx !== -1) {
      setValidationError(`Sentence #${emptyIdx + 1} cannot be empty.`);
      return;
    }
    const longIdx = cleaned.findIndex((s) => s.length > 1000);
    if (longIdx !== -1) {
      setValidationError(`Sentence #${longIdx + 1} exceeds the 1000-character limit.`);
      return;
    }

    setValidationError(null);
    setError(null);
    setLoading(true);
    try {
      const resp = await compareSentences({
        texts: cleaned,
        top_k_neighbors: topK,
        include_embeddings: false,
      });
      setCompareResult(resp);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (pair: string[]) => {
    setSentences(pair);
    setValidationError(null);
    void runCompare(pair);
  };

  const mapProjectionOverlay = useMemo(() => {
    if (!compareResult || compareResult.items.length < 2) return null;
    const first = compareResult.items[0];
    const second = compareResult.items[1];
    return {
      originalPoint: {
        label: 'Sentence #1',
        text: first.text,
        coordinates: first.coordinates,
        emotion: first.emotion_label as EmotionCategory,
        sentiment: first.sentiment_label,
      },
      steeredPoint: {
        label: 'Sentence #2',
        text: second.text,
        coordinates: second.coordinates,
        emotion: second.emotion_label as EmotionCategory,
        sentiment: second.sentiment_label,
      },
    };
  }, [compareResult]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-brand-teal" />
              Multi-Sentence 384D Similarity Comparison
            </CardTitle>
            <CardDescription>
              Compares 2–6 sentences via 384D embeddings, frozen UMAP coordinates, affect
              classifications, and nearest reference neighbors
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                applyPreset([
                  'The presentation explained the results clearly and directly.',
                  'The presentation explained the results clearly and directly.',
                ])
              }
            >
              Preset: Identical
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                applyPreset([
                  'Distributed consensus protocols bound tail latency across replicated nodes.',
                  'Fresh strawberries and basil smelled wonderful at the weekend market.',
                ])
              }
            >
              Preset: Unrelated
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="space-y-3">
            {sentences.map((val, idx) => (
              <div key={idx} className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label={`Sentence #${idx + 1}`}
                    placeholder={`Enter sentence #${idx + 1}…`}
                    value={val}
                    onChange={(e) => handleSentenceChange(idx, e.target.value)}
                  />
                </div>
                {sentences.length > 2 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    aria-label={`Remove sentence ${idx + 1}`}
                    onClick={() => handleRemoveSentence(idx)}
                  >
                    <Trash2 className="w-4 h-4 text-rose-700" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          {validationError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {validationError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={sentences.length >= 6}
                onClick={handleAddSentence}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Sentence ({sentences.length}/6)
              </Button>
              <div className="w-36">
                <Select
                  aria-label="Comparison nearest neighbors"
                  options={[
                    { value: '5', label: 'Top 5 Neighbors' },
                    { value: '10', label: 'Top 10 Neighbors' },
                  ]}
                  value={String(topK)}
                  onChange={(v) => setTopK(Number(v))}
                />
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              loading={loading}
              onClick={() => void runCompare()}
              leftIcon={<Play className="w-4 h-4" />}
            >
              Compare Sentences
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState
          title="Computing Multi-Sentence 384D Comparison…"
          description="Encoding all inputs in one batch via all-MiniLM-L6-v2 and projecting into UMAP."
        />
      ) : error ? (
        <ErrorAlert error={error} onRetry={() => void runCompare()} />
      ) : !compareResult ? (
        <EmptyState
          icon={<GitCompareArrows className="w-5 h-5" />}
          title="No Multi-Sentence Comparison Run Yet"
          description="Enter two or more sentences above (or choose Identical / Unrelated presets) and click Compare Sentences."
        />
      ) : (
        <div className="space-y-5">
          {/* Pairwise Similarity Breakdown */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Pairwise 384D Similarity &amp; Vector Geometry</CardTitle>
                <CardDescription>
                  Exact cosine similarity, Euclidean chord distance, angular separation, and UMAP
                  3D distance
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {compareResult.pairwise.map((pair) => {
                const rel = relationshipBadge(pair.relationship_label);
                return (
                  <div
                    key={`${pair.index_a}-${pair.index_b}`}
                    className="rounded-xl border border-border bg-background/70 p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-brand-navy">
                        Sentence #{pair.index_a + 1} vs. Sentence #{pair.index_b + 1}
                      </span>
                      <Badge variant={rel.variant}>{rel.text}</Badge>
                    </div>
                    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                      <div className="rounded-lg border border-border-subtle bg-background-surface px-2.5 py-2">
                        <span className="text-[10.5px] text-text-muted block">384D Cosine Sim</span>
                        <span className="font-mono font-bold text-brand-navy">
                          {formatNumber(pair.cosine_similarity, 4)}
                        </span>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-background-surface px-2.5 py-2">
                        <span className="text-[10.5px] text-text-muted block">Euclid Dist (384D)</span>
                        <span className="font-mono font-semibold text-brand-slate">
                          {formatNumber(pair.euclidean_distance_384d, 4)}
                        </span>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-background-surface px-2.5 py-2">
                        <span className="text-[10.5px] text-text-muted block">Angle θ</span>
                        <span className="font-mono font-semibold text-brand-teal">
                          {formatNumber(pair.angle_degrees, 2)}°
                        </span>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-background-surface px-2.5 py-2">
                        <span className="text-[10.5px] text-text-muted block">UMAP 3D Dist</span>
                        <span className="font-mono font-semibold text-amber-700">
                          {formatNumber(pair.umap_distance_3d, 3)}
                        </span>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-background-surface px-2.5 py-2">
                        <span className="text-[10.5px] text-text-muted block">Shared Corpus k-NN</span>
                        <span className="font-mono font-semibold text-brand-navy">
                          {pair.shared_neighbor_count}/{topK}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Cosine Similarity Matrix Table */}
              <div className="w-full overflow-x-auto pt-2">
                <table className="w-full min-w-[420px] text-xs font-mono border-collapse">
                  <thead>
                    <tr className="border-b border-border text-text-muted">
                      <th className="py-2 pr-3 text-left">Cosine Matrix</th>
                      {compareResult.items.map((item) => (
                        <th key={item.index} className="py-2 px-3 text-right">
                          S#{item.index + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {compareResult.cosine_matrix.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td className="py-2 pr-3 font-semibold text-brand-navy">S#{rIdx + 1}</td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`py-2 px-3 text-right ${
                              rIdx === cIdx
                                ? 'text-text-muted'
                                : val >= 0.72
                                ? 'text-emerald-700 font-semibold'
                                : val < 0.25
                                ? 'text-rose-700'
                                : 'text-brand-navy'
                            }`}
                          >
                            {formatPercent(val, 1)} ({formatNumber(val, 3)})
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Per-Sentence Profiles + UMAP Spatial Plot */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Sentence Embeddings &amp; Affect Breakdown</CardTitle>
                  <CardDescription>
                    Unit norms, UMAP coordinates, concept alignments, and RoBERTa classifications
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {compareResult.items.map((item) => (
                  <div
                    key={item.index}
                    className="rounded-xl border border-border bg-background/60 p-3 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="cyan">Sentence #{item.index + 1}</Badge>
                      <span className="font-mono text-[10.5px] text-text-muted">
                        ||E||₂={formatNumber(item.embedding_norm, 5)} &bull;{' '}
                        {formatCoordinates(item.coordinates, 2)}
                      </span>
                    </div>
                    <p className="text-text-primary leading-relaxed font-medium">{item.text}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge
                        variant={sentimentVariant(
                          item.sentiment_label,
                          item.sentiment_is_uncertain
                        )}
                      >
                        Sentiment: {item.sentiment_label} ({(item.sentiment_confidence * 100).toFixed(1)}%)
                      </Badge>
                      <Badge variant="violet">
                        Emotion: {formatEmotionDisplay(item.emotion_label as EmotionCategory)} ({item.emotion_raw_label}:{' '}
                        {(item.emotion_confidence * 100).toFixed(1)}%)
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {mapProjectionOverlay && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Compared Sentences in UMAP Space</CardTitle>
                    <CardDescription>
                      Sentence #1 vs Sentence #2 projected onto fitted corpus manifold
                    </CardDescription>
                  </div>
                  <ViewModeToggle mode={viewMode} onChange={setViewMode} />
                </CardHeader>
                <CardContent>
                  <SemanticSpacePlot
                    mode={viewMode}
                    semanticMap={semanticMap}
                    originalPoint={mapProjectionOverlay.originalPoint}
                    steeredPoint={mapProjectionOverlay.steeredPoint}
                    heightClassName="h-[300px] sm:h-[340px] lg:h-[360px]"
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
};