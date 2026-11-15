import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

export interface TrendDataPoint {
  label: string;
  value: number;
  formatted: string;
}

export interface CompletionTrendChartProps {
  data: TrendDataPoint[];
  height?: number;
  empty?: boolean;
}

export default function CompletionTrendChart({
  data,
  height = 140,
  empty = false,
}: CompletionTrendChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current || empty || data.length < 2) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, {
        renderer: 'canvas',
      });
    }

    const chart = chartInstance.current;
    const fontUi =
      typeof window !== 'undefined'
        ? getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() ||
          '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", system-ui, sans-serif'
        : '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", system-ui, sans-serif';

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const xLabels = data.map((d) => d.label);
    const seriesValues = data.map((d) => d.value);

    const options: echarts.EChartsCoreOption = {
      textStyle: { fontFamily: fontUi },
      animation: !prefersReducedMotion,
      animationDuration: 250,
      animationEasing: 'cubicOut',
      grid: {
        left: 8,
        right: 8,
        top: 14,
        bottom: 24,
        containLabel: false,
      },
      tooltip: {
        show: true,
        trigger: 'axis',
        backgroundColor: '#2A2724',
        borderColor: '#2A2724',
        borderRadius: 8,
        padding: [6, 10],
        textStyle: {
          color: '#F4F1EC',
          fontSize: 12,
          fontFamily: fontUi,
          fontWeight: 500,
        },
        formatter: (params: unknown) => {
          const p = Array.isArray(params) ? params[0] : params;
          if (!p || typeof p !== 'object' || !('dataIndex' in p)) return '';
          const idx = (p as { dataIndex: number }).dataIndex;
          const item = data[idx];
          return `<div style="font-size:10px; opacity:0.75; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:2px;">Day ${item?.label}</div><div style="font-weight:600; font-feature-settings:'tnum';">${item?.formatted}</div>`;
        },
      },
      xAxis: {
        type: 'category',
        data: xLabels,
        boundaryGap: false,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#8C827A',
          fontSize: 10,
          fontFamily: fontUi,
          margin: 10,
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        show: false,
        scale: false,
      },
      series: [
        {
          type: 'line',
          data: seriesValues,
          smooth: 0.3,
          showSymbol: false,
          symbolSize: 6,
          itemStyle: {
            color: '#2A2724',
          },
          lineStyle: {
            color: '#2A2724',
            width: 2,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(42, 39, 36, 0.12)' },
              { offset: 1, color: 'rgba(42, 39, 36, 0.00)' },
            ]),
          },
        },
      ],
    };

    chart.setOption(options);

    const resizeObserver = new ResizeObserver(() => {
      chart.resize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [data, empty]);

  if (empty || data.length < 2) {
    return (
      <div
        style={{
          height,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 'var(--r-xl)',
          background: 'rgba(233, 227, 216, 0.18)',
          color: 'var(--color-text-muted)',
          fontSize: 12,
          gap: 4,
        }}
      >
        <span>No trend data yet</span>
        <span style={{ fontSize: 11, opacity: 0.7 }}>Log tasks across multiple days</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height,
      }}
    />
  );
}
