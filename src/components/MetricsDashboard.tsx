import { useMemo } from 'react';
import { type Session } from '@/types/session';
import { isStalled, DEFAULT_STALL_THRESHOLD_MINUTES } from '@/utils/stallDetection';

export interface MetricsDashboardProps {
  /** Array of sessions to compute metrics from */
  sessions: Session[];
  /** Optional: stall threshold in minutes (default: 5) */
  stallThresholdMinutes?: number;
  /** Optional: token history window in milliseconds (default: 1 hour) */
  tokenHistoryWindowMs?: number;
}

/**
 * Token pricing per 1M tokens by model family (approximate)
 * These are rough estimates for cost calculations
 */
export const MODEL_TOKEN_RATES: Record<string, { input: number; output: number }> = {
  'sonnet': { input: 3.00, output: 15.00 },
  'opus': { input: 15.00, output: 75.00 },
  'codex': { input: 2.50, output: 10.00 },
  'gpt': { input: 5.00, output: 15.00 },
  'llama': { input: 0.20, output: 0.20 },
};

const DEFAULT_TOKEN_RATE = { input: 3.00, output: 15.00 };

/**
 * Get token rates for a model based on its name
 */
export function getModelTokenRates(model: string): { input: number; output: number } {
  const modelLower = model.toLowerCase();
  for (const [pattern, rates] of Object.entries(MODEL_TOKEN_RATES)) {
    if (modelLower.includes(pattern)) {
      return rates;
    }
  }
  return DEFAULT_TOKEN_RATE;
}

/**
 * Calculate cost estimate in USD for a session
 */
export function calculateSessionCost(session: Session): number {
  const rates = getModelTokenRates(session.model);
  const inputCost = (session.inputTokens / 1_000_000) * rates.input;
  const outputCost = (session.outputTokens / 1_000_000) * rates.output;
  return inputCost + outputCost;
}

/**
 * Calculate total cost for all sessions
 */
export function calculateTotalCost(sessions: Session[]): number {
  return sessions.reduce((total, session) => total + calculateSessionCost(session), 0);
}

/**
 * Format USD currency for display
 */
export function formatCost(cost: number): string {
  if (cost < 0.01) {
    return '<$0.01';
  }
  if (cost < 1) {
    return `$${cost.toFixed(2)}`;
  }
  if (cost < 100) {
    return `$${cost.toFixed(2)}`;
  }
  return `$${cost.toFixed(0)}`;
}

/**
 * Get sessions that were active within the given window
 */
export function getSessionsInWindow(sessions: Session[], windowMs: number): Session[] {
  const now = Date.now();
  return sessions.filter(session => {
    const updatedAt = new Date(session.updatedAt).getTime();
    return now - updatedAt <= windowMs;
  });
}

/**
 * Calculate total tokens from sessions
 */
export function calculateTotalTokens(sessions: Session[]): number {
  return sessions.reduce((total, session) => total + session.totalTokens, 0);
}

/**
 * Format large numbers for display (e.g., 1234567 -> "1.2M")
 */
export function formatLargeNumber(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1)}K`;
  }
  return num.toString();
}

/**
 * Group sessions by model and count them
 */
export function groupSessionsByModel(sessions: Session[]): Array<{ model: string; count: number }> {
  const groups: Record<string, number> = {};
  
  for (const session of sessions) {
    // Normalize model name to a simpler category
    const modelLower = session.model.toLowerCase();
    let modelKey = 'Other';
    
    if (modelLower.includes('sonnet')) {
      modelKey = 'Sonnet';
    } else if (modelLower.includes('opus')) {
      modelKey = 'Opus';
    } else if (modelLower.includes('codex') || modelLower.includes('gpt')) {
      modelKey = 'GPT/Codex';
    } else if (modelLower.includes('llama')) {
      modelKey = 'Llama';
    }
    
    groups[modelKey] = (groups[modelKey] || 0) + 1;
  }
  
  // Sort by count descending
  return Object.entries(groups)
    .map(([model, count]) => ({ model, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Colors for pie chart segments
 */
const PIE_COLORS: Record<string, string> = {
  'Sonnet': '#3b82f6', // blue
  'Opus': '#a855f7',   // purple
  'GPT/Codex': '#22c55e', // green
  'Llama': '#f97316',  // orange
  'Other': '#6b7280',  // gray
};

interface PieChartProps {
  data: Array<{ model: string; count: number }>;
  size?: number;
}

/**
 * Simple SVG pie chart component
 */
export function PieChart({ data, size = 120 }: PieChartProps) {
  const total = useMemo(() => data.reduce((sum, d) => sum + d.count, 0), [data]);
  
  const segments = useMemo(() => {
    if (total === 0) return [];
    
    let currentAngle = -90; // Start from top
    return data.map(({ model, count }) => {
      const percentage = count / total;
      const angle = percentage * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle = endAngle;
      
      // Convert angles to radians for SVG path
      const startRad = (startAngle * Math.PI) / 180;
      const endRad = (endAngle * Math.PI) / 180;
      
      const radius = size / 2 - 2;
      const cx = size / 2;
      const cy = size / 2;
      
      // Calculate arc path
      const x1 = cx + radius * Math.cos(startRad);
      const y1 = cy + radius * Math.sin(startRad);
      const x2 = cx + radius * Math.cos(endRad);
      const y2 = cy + radius * Math.sin(endRad);
      
      const largeArc = angle > 180 ? 1 : 0;
      
      const path = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      
      return {
        model,
        count,
        percentage,
        path,
        color: PIE_COLORS[model] || PIE_COLORS['Other'],
      };
    });
  }, [data, total, size]);

  if (total === 0) {
    return (
      <div 
        className="flex items-center justify-center text-slate-500 dark:text-gray-500 text-sm transition-colors duration-200"
        style={{ width: size, height: size }}
        data-testid="pie-chart-empty"
      >
        No data
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <svg 
        width={size} 
        height={size} 
        data-testid="pie-chart"
        aria-label="Sessions by model pie chart"
      >
        {segments.map(({ model, path, color }) => (
          <path
            key={model}
            d={path}
            fill={color}
            stroke="#1e293b"
            strokeWidth="1"
            data-testid={`pie-segment-${model.toLowerCase().replace(/[^a-z]/g, '-')}`}
          />
        ))}
      </svg>
      <div className="flex flex-col gap-1 text-sm" data-testid="pie-legend">
        {segments.map(({ model, count, percentage, color }) => (
          <div key={model} className="flex items-center gap-2" data-testid={`legend-${model.toLowerCase().replace(/[^a-z]/g, '-')}`}>
            <div 
              className="w-3 h-3 rounded-sm" 
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            <span className="text-slate-700 dark:text-gray-300 transition-colors duration-200">{model}</span>
            <span className="text-slate-500 dark:text-gray-500 transition-colors duration-200">
              {count} ({(percentage * 100).toFixed(0)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Metric card component for displaying a single metric
 */
interface MetricCardProps {
  label: string;
  value: string | number;
  testId: string;
  icon?: React.ReactNode;
  warning?: boolean;
}

function MetricCard({ label, value, testId, icon, warning }: MetricCardProps) {
  return (
    <div 
      className={`
        flex flex-col p-4 rounded-lg border transition-colors duration-200
        ${warning 
          ? 'bg-red-500/10 border-red-500/50' 
          : 'bg-white/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
        }
      `}
      data-testid={testId}
    >
      <div className="flex items-center gap-2 mb-1">
        {icon && <span className={warning ? 'text-red-400' : 'text-slate-500 dark:text-gray-400 transition-colors duration-200'}>{icon}</span>}
        <span className={`text-sm font-medium ${warning ? 'text-red-400' : 'text-slate-500 dark:text-gray-400'} transition-colors duration-200`}>
          {label}
        </span>
      </div>
      <span 
        className={`text-2xl font-bold ${warning ? 'text-red-300' : 'text-slate-900 dark:text-white'} transition-colors duration-200`}
        data-testid={`${testId}-value`}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * MetricsDashboard component displays aggregate metrics header
 * Shows total sessions, tokens, cost estimate, and stalled sessions
 */
export function MetricsDashboard({ 
  sessions, 
  stallThresholdMinutes = DEFAULT_STALL_THRESHOLD_MINUTES,
  tokenHistoryWindowMs = 60 * 60 * 1000, // 1 hour default
}: MetricsDashboardProps) {
  // Count total active sessions
  const totalActiveSessions = sessions.length;
  
  // Get sessions in last hour and calculate total tokens
  const sessionsInWindow = useMemo(
    () => getSessionsInWindow(sessions, tokenHistoryWindowMs),
    [sessions, tokenHistoryWindowMs]
  );
  const totalTokensLastHour = useMemo(
    () => calculateTotalTokens(sessionsInWindow),
    [sessionsInWindow]
  );
  
  // Calculate total cost estimate
  const totalCost = useMemo(() => calculateTotalCost(sessions), [sessions]);
  
  // Count stalled sessions
  const stalledCount = useMemo(
    () => sessions.filter(s => isStalled(s, stallThresholdMinutes)).length,
    [sessions, stallThresholdMinutes]
  );
  
  // Group sessions by model for pie chart
  const modelGroups = useMemo(() => groupSessionsByModel(sessions), [sessions]);

  return (
    <div 
      className="mb-6 p-4 bg-slate-100/50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors duration-200"
      data-testid="metrics-dashboard"
    >
      <h2 className="text-lg font-semibold text-slate-800 dark:text-gray-200 mb-4 transition-colors duration-200">System Health</h2>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Active Sessions */}
        <MetricCard
          label="Active Sessions"
          value={totalActiveSessions}
          testId="metric-active-sessions"
          icon={
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
            </svg>
          }
        />
        
        {/* Total Tokens (Last Hour) */}
        <MetricCard
          label="Tokens (Last Hour)"
          value={formatLargeNumber(totalTokensLastHour)}
          testId="metric-tokens-last-hour"
          icon={
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M2 5a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V5zm3.293 1.293a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 01-1.414-1.414L7.586 10 5.293 7.707a1 1 0 010-1.414zM11 12a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
            </svg>
          }
        />
        
        {/* Cost Estimate */}
        <MetricCard
          label="Est. Cost"
          value={formatCost(totalCost)}
          testId="metric-cost-estimate"
          icon={
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
            </svg>
          }
        />
        
        {/* Stalled Sessions */}
        <MetricCard
          label="Stalled Sessions"
          value={stalledCount}
          testId="metric-stalled-sessions"
          warning={stalledCount > 0}
          icon={
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>
      
      {/* Sessions by Model */}
      <div className="mt-4" data-testid="sessions-by-model">
        <h3 className="text-sm font-medium text-slate-500 dark:text-gray-400 mb-3 transition-colors duration-200">Sessions by Model</h3>
        <PieChart data={modelGroups} />
      </div>
    </div>
  );
}

export default MetricsDashboard;
