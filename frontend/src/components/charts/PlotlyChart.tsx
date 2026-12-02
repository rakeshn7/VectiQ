import React, { useEffect, useRef, useState } from 'react';
import Plot, { type PlotParams } from 'react-plotly.js';
import type { Config, Data, Layout } from 'plotly.js';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { cn } from '@/utils/cn';

// Safe CJS/ESM interop for react-plotly.js under Vite bundler
const SafePlot = ((Plot as unknown as { default?: typeof Plot }).default ?? Plot) as typeof Plot;

export function createLightPlotlyLayout(): Partial<Layout> {
  return {
    paper_bgcolor: 'rgba(255, 255, 255, 0)',
    plot_bgcolor: '#FAF9F6',
    font: {
      family: 'Inter, system-ui, sans-serif',
      color: '#475569',
      size: 12,
    },
    margin: { l: 52, r: 24, t: 36, b: 48 },
    hoverlabel: {
      bgcolor: '#FFFFFF',
      bordercolor: '#1B2E4B',
      font: {
        family: 'Inter, system-ui, sans-serif',
        color: '#132033',
        size: 12,
      },
    },
    legend: {
      bgcolor: 'rgba(255, 255, 255, 0.92)',
      bordercolor: '#E2DFD7',
      borderwidth: 1,
      font: { color: '#132033', size: 11 },
    },
  };
}

export const LIGHT_PLOTLY_LAYOUT: Partial<Layout> = createLightPlotlyLayout();

export const DEFAULT_PLOTLY_CONFIG: Partial<Config> = {
  responsive: true,
  displaylogo: false,
  modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
};

export interface PlotlyChartProps {
  data: Data[];
  layout?: Partial<Layout>;
  config?: Partial<Config>;
  onClick?: PlotParams['onClick'];
  plotKey?: string;
  revision?: number;
  className?: string;
  heightClassName?: string;
  touchScrollSafe?: boolean;
}

export const PlotlyChart: React.FC<PlotlyChartProps> = ({
  data,
  layout,
  config,
  onClick,
  plotKey,
  revision,
  className,
  heightClassName = 'h-[340px] sm:h-[420px]',
  touchScrollSafe = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(1024);

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        const w = containerRef.current.clientWidth;
        if (w > 0) {
          setContainerWidth(w);
          return;
        }
      }
      if (typeof window !== 'undefined') {
        setContainerWidth(window.innerWidth);
      }
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect.width > 0) {
            setContainerWidth(entry.contentRect.width);
          }
        }
      });
      ro.observe(containerRef.current);
      return () => ro.disconnect();
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }
    return undefined;
  }, []);

  const isNarrow = containerWidth < 560;
  const baseLayout = createLightPlotlyLayout();
  const reqMargin = layout?.margin ?? baseLayout.margin ?? { l: 52, r: 24, t: 36, b: 48 };
  const isZeroSideMargin = (reqMargin.l ?? 52) === 0 && (reqMargin.r ?? 24) === 0;

  const responsiveMargin = isNarrow
    ? isZeroSideMargin
      ? { l: 0, r: 0, t: Math.min(reqMargin.t ?? 28, 28), b: 12 }
      : {
          l: Math.min(reqMargin.l ?? 52, 42),
          r: Math.min(reqMargin.r ?? 24, 12),
          t: Math.min(reqMargin.t ?? 36, 30),
          b: Math.max(reqMargin.b ?? 48, 56),
        }
    : reqMargin;

  const mergedLayout: Partial<Layout> = {
    ...baseLayout,
    ...layout,
    autosize: true,
    font: {
      ...baseLayout.font,
      ...layout?.font,
      size: isNarrow ? 10.5 : (layout?.font?.size ?? 12),
    },
    margin: responsiveMargin,
    legend: isNarrow
      ? {
          ...baseLayout.legend,
          ...layout?.legend,
          orientation: 'h',
          x: 0,
          xanchor: 'left',
          y: -0.22,
          yanchor: 'top',
          font: { color: '#132033', size: 10 },
        }
      : {
          ...baseLayout.legend,
          ...layout?.legend,
        },
  };

  const mergedConfig: Partial<Config> = {
    ...DEFAULT_PLOTLY_CONFIG,
    scrollZoom: !touchScrollSafe && !isNarrow,
    displayModeBar: isNarrow ? false : undefined,
    ...config,
    modeBarButtonsToRemove: [...(DEFAULT_PLOTLY_CONFIG.modeBarButtonsToRemove ?? [])],
  };

  return (
    <ErrorBoundary fallbackTitle="Visualization Rendering Error">
      <div
        ref={containerRef}
        className={cn(
          'w-full relative rounded-xl overflow-hidden',
          touchScrollSafe ? 'touch-pan-y' : 'touch-auto',
          heightClassName,
          className
        )}
      >
        <SafePlot
          key={plotKey}
          data={data}
          layout={mergedLayout}
          config={mergedConfig}
          revision={revision}
          onClick={onClick}
          useResizeHandler
          style={{ width: '100%', height: '100%' }}
        />
        {touchScrollSafe && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10 touch-pan-y bg-transparent"
          />
        )}
      </div>
    </ErrorBoundary>
  );
};
