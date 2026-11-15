import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, MarkPointComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([BarChart, GridComponent, TooltipComponent, MarkPointComponent, CanvasRenderer]);

interface BarDataPoint {
  label: string;
  value: number;
  formatted?: string;
}

interface MiniBarChartProps {
  data: BarDataPoint[];
  peakIndex?: number;
  peakTooltip?: string;
  defaultBarColor?: string;
  peakBarColor?: string;
  height?: number;
  barWidth?: number;
}

export default function MiniBarChart({
  data,
  peakIndex = 3,
  peakTooltip,
  defaultBarColor = '#EBE6DD',
  peakBarColor = '#2A2724',
  height = 95,
  barWidth = 16,
}: MiniBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(containerRef.current, undefined, {
        renderer: 'canvas',
      });
    }

    const chart = chartInstance.current;

    const xLabels = data.map((d) => d.label);
    const seriesData = data.map((d, idx) => ({
      value: d.value,
      itemStyle: {
        color: idx === peakIndex ? peakBarColor : defaultBarColor,
        borderRadius: [6, 6, 6, 6],
      },
    }));

    const fontUi = typeof window !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() ||
        '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", system-ui, "Segoe UI", sans-serif'
      : '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", system-ui, "Segoe UI", sans-serif';

    const options: echarts.EChartsCoreOption = {
      textStyle: {
        fontFamily: fontUi,
      },
      animation: true,
      animationDuration: 280,
      animationEasing: 'cubicOut',
      grid: {
        left: 20,
        right: 20,
        top: peakTooltip ? 32 : 10,
        bottom: 24,
        containLabel: false,
      },
      tooltip: {
        show: true,
        trigger: 'item',
        backgroundColor: '#2A2724',
        borderColor: '#2A2724',
        borderRadius: 6,
        padding: [4, 8],
        textStyle: {
          color: '#ffffff',
          fontSize: 11,
          fontFamily: fontUi,
          fontWeight: 600,
        },
        formatter: (params: any) => {
          const item = data[params.dataIndex];
          return item.formatted || `${item.value}`;
        },
      },
      xAxis: {
        type: 'category',
        data: xLabels,
        boundaryGap: true,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#8E8A83',
          fontSize: 11,
          fontFamily: fontUi,
          margin: 6,
          align: 'center',
        },
      },
      yAxis: {
        type: 'value',
        show: false,
        splitLine: { show: false },
      },
      series: [
        {
          type: 'bar',
          barWidth: barWidth,
          data: seriesData,
          markPoint: peakTooltip
            ? {
                symbol: 'roundRect',
                symbolSize: [72, 20],
                symbolOffset: [0, -18],
                data: [
                  {
                    name: 'Peak',
                    coord: [peakIndex, data[peakIndex]?.value ?? 0],
                    value: peakTooltip,
                    label: {
                      show: true,
                      color: '#ffffff',
                      fontSize: 10,
                      fontWeight: 600,
                      fontFamily: fontUi,
                      formatter: peakTooltip,
                    },
                    itemStyle: {
                      color: '#2A2724',
                      shadowBlur: 8,
                      shadowColor: 'rgba(0,0,0,0.2)',
                    },
                  },
                ],
              }
            : undefined,
        },
      ],
    };

    chart.setOption(options);

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [data, peakIndex, peakTooltip, defaultBarColor, peakBarColor]);

  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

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
