import React from 'react';
import type { Currency, Language } from '../types';

interface ChartData {
  label: string;
  value: number;
}

interface MonthlyChartProps {
  data: ChartData[];
  currency: Currency;
  language: Language;
  translations: Record<string, string>;
}

const MonthlyChart: React.FC<MonthlyChartProps> = ({ data, currency, language, translations }) => {
    const formatCurrency = (value: number) => {
        const locale = currency === 'ILS' ? 'he-IL' : 'en-US';
        return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(value);
    };

    const maxValue = Math.max(...data.map(item => item.value), 1); // Avoid division by zero
    const chartHeight = 250;
    const barWidth = 45;
    const barMargin = 25;
    const chartWidth = data.length * (barWidth + barMargin);

    if (data.length === 0) {
        return <div className="text-center p-8 text-gray-500 dark:text-gray-400">{translations.noDataForChart}</div>
    }

    return (
        <div className="overflow-x-auto p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
            <svg width={chartWidth} height={chartHeight + 40} className="font-sans" aria-label={translations.monthlyTotals}>
                <g>
                    {data.map((item, index) => {
                        const barHeight = (item.value / maxValue) * chartHeight;
                        const x = index * (barWidth + barMargin);
                        const y = chartHeight - barHeight;

                        return (
                            <g key={item.label} className="group" role="figure" aria-label={`${item.label}: ${formatCurrency(item.value)}`}>
                                <rect
                                    x={x}
                                    y={y}
                                    width={barWidth}
                                    height={barHeight > 0 ? barHeight : 0}
                                    className="fill-cyan-500 group-hover:fill-cyan-600 transition-colors"
                                    rx="4"
                                />
                                <text
                                    x={x + barWidth / 2}
                                    y={chartHeight + 20}
                                    textAnchor="middle"
                                    className="text-xs fill-current text-gray-600 dark:text-gray-400"
                                >
                                    {item.label}
                                </text>
                                {item.value > 0 && (
                                    <text
                                        x={x + barWidth / 2}
                                        y={y - 8}
                                        textAnchor="middle"
                                        className="text-sm font-bold fill-current text-gray-800 dark:text-gray-200 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
                                    >
                                        {formatCurrency(item.value)}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </g>
            </svg>
        </div>
    );
};

export default MonthlyChart;
