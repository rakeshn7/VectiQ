import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Select } from '@/components/ui';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { parseApiError, transformSentenceEmotion, type ParsedApiError } from '@/services';
import type { EmotionTransformResponse, TargetTransformEmotion } from '@/types/api';
import { formatEmotionDisplay, sentimentVariant } from '@/utils/emotionDistribution';
import { formatCoordinates, formatNumber } from '@/utils/format';

export const TRANSFORM_EMOTION_OPTIONS: Array<{
  value: TargetTransformEmotion;
  label: string;
}> = [
  { value: 'excited', label: 'Excited (GoEmotions: excitement)' },
  { value: 'joy', label: 'Joy / Happy' },
  { value: 'sadness', label: 'Sadness' },
  { value: 'anger', label: 'Anger / Frustrated' },
  { value: 'fear', label: 'Fear / Anxious' },
  { value: 'surprise', label: 'Surprise' },
  { value: 'disgust', label: 'Disgust' },
  { value: 'love', label: 'Love / Grateful' },
  { value: 'neutral', label: 'Neutral (De-escalate Affect)' },
];

export interface EmotionTransformPanelProps {
  text: string;
  onResultChange?: (result: EmotionTransformResponse | null) => void;
}

/**
 * Controlled Emotion-Based Sentence Rewriting (Operation B) — distinct from 384D Vector Steering (Operation A).
 */
export const EmotionTransformPanel: React.FC<EmotionTransformPanelProps> = ({
  text,
  onResultChange,
}) => {
  const [targetEmotion, setTargetEmotion] = useState<TargetTransformEmotion>('excited');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [result, setResult] = useState<EmotionTransformResponse | null>(null);

  const handleTransform = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setValidationError('Enter an input sentence above before running emotion sentence rewriting.');
      return;
    }
    if (trimmed.length > 1000) {
      setValidationError('Input sentence must be 1000 characters or fewer.');
      return;
    }
    setValidationError(null);
    setError(null);
    setLoading(true);
    try {
      const resp = await transformSentenceEmotion({
        text: trimmed,
        target_emotion: targetEmotion,
      });
      setResult(resp);
      onResultChange?.(resp);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const statusBadge = result
    ? result.verification_status === 'verified'
      ? { variant: 'emerald' as const, label: 'Verified Preservation & Affect' }
      : result.verification_status === 'flagged'
      ? { variant: 'amber' as const, label: 'Flagged — Partial / Uncertain' }
      : { variant: 'rose' as const, label: 'Rejected — Meaning or Content Guard' }
    : null;

  return (
    <Card className="border-brand-teal/35">
      <CardHeader className="bg-teal-50/45">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge variant="violet">Operation B • Independent Sentence Rewriting</Badge>
            <Badge variant="neutral">Not Vector Steering</Badge>
          </div>
          <CardTitle className="flex items-center gap-2 text-brand-navy">
            <Wand2 className="w-4 h-4 text-brand-teal" />
            Emotion-Based Sentence Transformation
          </CardTitle>
          <CardDescription>
            Rewrites sentence affect while auditing entities, negation, classifier predictions,
            and 384D meaning retention
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-xl border border-border bg-background/70 px-3.5 py-2.5 text-[11px] text-text-secondary leading-relaxed">
          <strong className="text-brand-navy">Operation A vs. Operation B:</strong> Contrastive{' '}
          <span className="font-medium text-brand-navy">Vector Steering</span> shifts a frozen 384D
          embedding (<code className="font-mono">normalize(E + α·D)</code>) without modifying text.{' '}
          <span className="font-medium text-brand-teal">Emotion Transformation</span> rewrites phrasing
          into the chosen emotion while preserving entities, events, and negation—then re-scores the
          output with the same RoBERTa &amp; MiniLM models.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-7">
            <Select
              label="Target Emotion for Sentence Rewriting"
              options={TRANSFORM_EMOTION_OPTIONS}
              value={targetEmotion}
              onChange={(val) => setTargetEmotion(val as TargetTransformEmotion)}
            />
          </div>
          <div className="sm:col-span-5">
            <Button
              type="button"
              variant="primary"
              size="md"
              className="w-full"
              loading={loading}
              onClick={() => void handleTransform()}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Transform Sentence
            </Button>
          </div>
        </div>

        {validationError && (
          <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {validationError}
          </div>
        )}

        {error && <ErrorAlert error={error} onRetry={() => void handleTransform()} />}

        {result && (
          <div className="space-y-4 pt-2 border-t border-border-subtle">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {statusBadge && <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>}
              <span className="text-[11px] font-mono text-text-muted">
                Engine: {result.external_llm_configured ? 'External LLM' : 'Local Clause Rewriter + ML Verify'} &bull; {result.candidates_evaluated} candidates checked
              </span>
            </div>

            {result.verification_status === 'rejected' && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-900">
                <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">Transformation Rejected:</strong>{' '}
                  {result.uncertainty_reason || 'Output violated meaning, negation, or entity preservation checks.'}
                </div>
              </div>
            )}

            {result.verification_status === 'flagged' && result.uncertainty_reason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/85 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">Honest Uncertainty Notice:</strong>{' '}
                  {result.uncertainty_reason}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-border bg-background/75 p-3.5 space-y-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-brand-navy">Original Sentence</span>
                  <span className="font-mono text-[10.5px] text-text-muted break-words">
                    {formatCoordinates(result.original_coordinates, 2)}
                  </span>
                </div>
                <p className="text-sm text-text-primary leading-relaxed break-words">{result.original_text}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge
                    variant={sentimentVariant(
                      result.original_sentiment.predicted_label,
                      result.original_sentiment.is_uncertain
                    )}
                  >
                    {result.original_sentiment.predicted_label} ({(result.original_sentiment.confidence * 100).toFixed(1)}%)
                  </Badge>
                  <Badge variant="neutral">
                    {formatEmotionDisplay(result.original_emotion.predicted_emotion)} ({result.original_emotion.raw_top_label}: {(result.original_emotion.confidence * 100).toFixed(1)}%)
                  </Badge>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 space-y-2 min-w-0 ${
                  result.verification_status === 'verified'
                    ? 'border-emerald-300 bg-emerald-50/45'
                    : result.verification_status === 'flagged'
                    ? 'border-amber-300 bg-amber-50/45'
                    : 'border-rose-300 bg-rose-50/45'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-brand-teal flex items-center gap-1.5">
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    Transformed ({result.target_emotion})
                  </span>
                  <span className="font-mono text-[10.5px] text-text-muted break-words">
                    {formatCoordinates(result.transformed_coordinates, 2)}
                  </span>
                </div>
                <p className="text-sm font-medium text-brand-navy leading-relaxed break-words">
                  {result.transformed_text}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge
                    variant={sentimentVariant(
                      result.transformed_sentiment.predicted_label,
                      result.transformed_sentiment.is_uncertain
                    )}
                  >
                    {result.transformed_sentiment.predicted_label} ({(result.transformed_sentiment.confidence * 100).toFixed(1)}%)
                  </Badge>
                  <Badge variant="violet">
                    {formatEmotionDisplay(result.transformed_emotion.predicted_emotion)} ({result.transformed_emotion.raw_top_label}: {(result.transformed_emotion.confidence * 100).toFixed(1)}%)
                  </Badge>
                </div>
              </div>
            </div>

            {/* Meaning & Preservation Telemetry */}
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl border border-border bg-background/60 p-2.5">
                <div className="text-[10.5px] text-text-muted">384D Meaning Sim</div>
                <div className="font-mono font-semibold text-brand-navy mt-0.5">
                  {formatNumber(result.preservation.semantic_similarity_384d, 4)}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-2.5">
                <div className="text-[10.5px] text-text-muted">Negation Preserved</div>
                <div className="font-mono font-semibold mt-0.5 flex items-center gap-1 text-brand-navy">
                  {result.preservation.negation_preserved ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Yes</span>
                    </>
                  ) : (
                    <span className="text-rose-700">Changed</span>
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-2.5">
                <div className="text-[10.5px] text-text-muted">Entity Retention</div>
                <div className="font-mono font-semibold text-brand-navy mt-0.5">
                  {(result.preservation.entity_retention * 100).toFixed(0)}%
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-2.5">
                <div className="text-[10.5px] text-text-muted">Target Classifier Score</div>
                <div className="font-mono font-semibold text-brand-teal mt-0.5">
                  {(result.target_emotion_score * 100).toFixed(1)}%
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};