import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, MarkLineComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([LineChart, GridComponent, TooltipComponent, MarkLineComponent, CanvasRenderer]);

export interface TrendPoint {
  label: string;
  value: number;
  formatted?: string;
}

export interface LinearTrendChartProps {
  data: TrendPoint[];
  height?: number;
  accentColor?: string;
  gradientStart?: string;
  gradientMiddle?: string;
  gradientEnd?: string;
  showBaseline?: boolean;
}

export default function LinearTrendChart({
  data,
  height = 82,
  accentColor = '#059669',
  gradientStart = 'rgba(5, 150, 105, 0.40)',
  gradientMiddle = 'rgba(5, 150, 105, 0.15)',
  gradientEnd = 'rgba(5, 150, 105, 0.00)',
  showBaseline = true,
}: LinearTrendChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current || !data || data.length < 2) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, {
        renderer: 'canvas',
      });
    }

    const chart = chartInstance.current;
    const fontUi = typeof window !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() ||
      '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", sans-serif'
      : '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", sans-serif';

    const prefersReducedMotion = typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const xLabels = data.map(d => d.label);
    const seriesValues = data.map(d => d.value);

    const options: echarts.EChartsCoreOption = {
      textStyle: { fontFamily: fontUi },
      animation: !prefersReducedMotion,
      animationDuration: 350,
      animationEasing: 'cubicOut',
      grid: {
        left: 2,
        right: 2,
        top: 6,
        bottom: 8,
        containLabel: false,
      },
      tooltip: {
        show: true,
        trigger: 'axis',
        backgroundColor: '#1E1B18',
        borderColor: 'rgba(255, 255, 255, 0.12)',
        borderRadius: 8,
        padding: [6, 10],
        textStyle: {
          color: '#F4F1EC',
          fontSize: 12,
          fontFamily: fontUi,
          fontWeight: 500,
        },
        formatter: (params: any) => {
          const p = Array.isArray(params) ? params[0] : params;
          if (!p) return '';
          const item = data[p.dataIndex];
          return `<div style="font-size:10px; opacity:0.75; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:2px;">${item?.label}</div><div style="font-weight:600; color:${accentColor};">${item?.formatted || item?.value}</div>`;
        },
      },
      xAxis: {
        type: 'category',
        data: xLabels,
        boundaryGap: false,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        show: false,
        scale: true,
        splitLine: { show: false },
      },
      series: [
        {
          type: 'line',
          data: seriesValues,
          smooth: 0.25,
          showSymbol: false,
          symbolSize: 6,
          itemStyle: {
            color: accentColor,
          },
          lineStyle: {
            color: accentColor,
            width: 2.5,
            cap: 'round',
            join: 'round',
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: gradientStart },
              { offset: 0.75, color: gradientMiddle },
              { offset: 1, color: gradientEnd },
            ]),
          },
          markLine: showBaseline ? {
            symbol: 'none',
            silent: true,
            lineStyle: {
              type: 'dashed',
              color: 'rgba(255, 255, 255, 0.22)',
              width: 1,
            },
            data: [{ type: 'min' }],
            label: { show: false },
          } : undefined,
        },
      ],
    };

    chart.setOption(options);
    requestAnimationFrame(() => {
      if (chartInstance.current && !chartInstance.current.isDisposed()) {
        chartInstance.current.resize();
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      if (chartInstance.current && !chartInstance.current.isDisposed()) {
        chartInstance.current.resize();
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      if (chartInstance.current) {
        chartInstance.current.dispose();
        chartInstance.current = null;
      }
    };
  }, [data, height, accentColor, gradientStart, gradientMiddle, gradientEnd, showBaseline]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height,
        position: 'relative',
      }}
    />
  );
}

