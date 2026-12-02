import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { ParsedApiError } from '@/services';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

export interface ErrorAlertProps {
  title?: string;
  error: ParsedApiError | string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorAlert: React.FC<ErrorAlertProps> = ({
  title,
  error,
  onRetry,
  className,
}) => {
  const parsed: ParsedApiError =
    typeof error === 'string'
      ? {
          status: null,
          code: 'ERROR',
          message: error,
          details: [],
          isNetworkError: false,
          isNotImplemented: false,
        }
      : error;

  const heading =
    title ||
    (parsed.isNotImplemented
      ? 'Service Temporarily Unavailable'
      : parsed.isNetworkError
      ? 'Unable to Connect'
      : 'Could Not Complete Request');

  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-900',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold text-rose-950">{heading}</h4>
          </div>
          <p className="mt-1 text-xs text-rose-800 leading-relaxed">{parsed.message}</p>

          {parsed.details.length > 0 && (
            <ul className="mt-2.5 space-y-1 border-t border-rose-200 pt-2 text-xs text-rose-800">
              {parsed.details.map((detail, idx) => (
                <li key={idx}>
                  {detail.field ? <span className="font-semibold text-rose-950">{detail.field}: </span> : null}
                  {detail.issue}
                </li>
              ))}
            </ul>
          )}

          {onRetry && (
            <div className="mt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                className="border-rose-300 bg-white text-rose-800 hover:bg-rose-100 hover:text-rose-950"
              >
                Retry
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
