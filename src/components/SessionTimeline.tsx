import { useMemo } from 'react';
import { type SessionDetailResponse, type ParsedMessage } from '@/hooks/useSessionDetail';

/**
 * Props for SessionTimeline component
 */
export interface SessionTimelineProps {
  /** Session detail data to visualize */
  sessionDetail: SessionDetailResponse | null;
}

/**
 * Timeline event representing a message or tool call
 */
export interface TimelineEvent {
  id: string;
  type: 'user' | 'assistant' | 'tool' | 'system';
  timestamp: string;
  content: string;
  toolName?: string;
}

/**
 * Get the color classes for a timeline event based on its type
 */
export function getEventColor(type: TimelineEvent['type']): {
  bg: string;
  border: string;
  text: string;
  label: string;
} {
  switch (type) {
    case 'user':
      return {
        bg: 'bg-blue-500',
        border: 'border-blue-400',
        text: 'text-blue-600 dark:text-blue-400',
        label: 'User',
      };
    case 'assistant':
      return {
        bg: 'bg-purple-500',
        border: 'border-purple-400',
        text: 'text-purple-600 dark:text-purple-400',
        label: 'Assistant',
      };
    case 'tool':
      return {
        bg: 'bg-green-500',
        border: 'border-green-400',
        text: 'text-green-600 dark:text-green-400',
        label: 'Tool',
      };
    case 'system':
      return {
        bg: 'bg-gray-500',
        border: 'border-gray-400',
        text: 'text-gray-600 dark:text-gray-400',
        label: 'System',
      };
  }
}

/**
 * Parse messages into timeline events
 */
export function parseTimelineEvents(messages: ParsedMessage[]): TimelineEvent[] {
  return messages.map((msg) => ({
    id: msg.id,
    type: msg.role,
    timestamp: msg.timestamp,
    content: msg.content.slice(0, 100) + (msg.content.length > 100 ? '...' : ''),
    toolName: msg.toolName,
  }));
}

/**
 * Format timestamp for display
 */
export function formatTimelineTime(timestamp: string): string {
  try {
    const date = new Date(timestamp);
    // Check if date is valid
    if (isNaN(date.getTime())) {
      return timestamp;
    }
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return timestamp;
  }
}

/**
 * Calculate the position of an event on the timeline (0-100%)
 */
export function calculateEventPosition(
  timestamp: string,
  startTime: Date,
  endTime: Date
): number {
  const eventTime = new Date(timestamp).getTime();
  const start = startTime.getTime();
  const end = endTime.getTime();
  const duration = end - start;

  if (duration === 0) return 50; // Single event, center it

  const position = ((eventTime - start) / duration) * 100;
  return Math.max(0, Math.min(100, position));
}

/**
 * Get time markers for the timeline axis
 */
export function getTimeMarkers(
  startTime: Date,
  endTime: Date,
  count: number = 5
): Array<{ position: number; label: string }> {
  const markers: Array<{ position: number; label: string }> = [];
  const duration = endTime.getTime() - startTime.getTime();

  for (let i = 0; i < count; i++) {
    const position = (i / (count - 1)) * 100;
    const time = new Date(startTime.getTime() + (duration * i) / (count - 1));
    markers.push({
      position,
      label: formatTimelineTime(time.toISOString()),
    });
  }

  return markers;
}

/**
 * SessionTimeline component displays session activity over time.
 * Shows a horizontal timeline with events for messages, tool calls, and timing markers.
 */
export function SessionTimeline({
  sessionDetail,
}: SessionTimelineProps): React.ReactElement {
  const events = useMemo(() => {
    if (!sessionDetail?.messages || sessionDetail.messages.length === 0) {
      return [];
    }
    return parseTimelineEvents(sessionDetail.messages);
  }, [sessionDetail?.messages]);

  const { startTime, endTime, markers } = useMemo(() => {
    if (events.length === 0) {
      const now = new Date();
      return {
        startTime: now,
        endTime: now,
        markers: [],
      };
    }

    const timestamps = events.map((e) => new Date(e.timestamp).getTime());
    const start = new Date(Math.min(...timestamps));
    const end = new Date(Math.max(...timestamps));

    // Add a small buffer to prevent events at exact boundaries
    const buffer = (end.getTime() - start.getTime()) * 0.05 || 1000;
    const bufferedStart = new Date(start.getTime() - buffer);
    const bufferedEnd = new Date(end.getTime() + buffer);

    return {
      startTime: bufferedStart,
      endTime: bufferedEnd,
      markers: getTimeMarkers(bufferedStart, bufferedEnd),
    };
  }, [events]);

  // Empty state
  if (events.length === 0) {
    return (
      <div
        data-testid="session-timeline"
        className="flex flex-col items-center justify-center py-8 text-slate-400 dark:text-gray-400 transition-colors duration-200"
      >
        <svg
          className="w-12 h-12 mb-3"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <p className="text-sm font-medium">No timeline events</p>
        <p className="text-xs mt-1">Session has no messages to display</p>
      </div>
    );
  }

  return (
    <div data-testid="session-timeline" className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-600 dark:text-gray-300 transition-colors duration-200">Session Timeline</h3>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <span className="text-slate-500 dark:text-gray-400 transition-colors duration-200">User</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-purple-500" />
            <span className="text-slate-500 dark:text-gray-400 transition-colors duration-200">Assistant</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-slate-500 dark:text-gray-400 transition-colors duration-200">Tool</span>
          </span>
        </div>
      </div>

      {/* Timeline container */}
      <div className="relative">
        {/* Timeline axis */}
        <div className="relative h-2 bg-slate-300 dark:bg-gray-700 rounded-full mb-8 transition-colors duration-200">
          {/* Time markers */}
          {markers.map((marker, idx) => (
            <div
              key={idx}
              className="absolute top-full mt-1"
              style={{ left: `${marker.position}%`, transform: 'translateX(-50%)' }}
            >
              <div className="w-px h-2 bg-slate-400 dark:bg-gray-600 mx-auto transition-colors duration-200" />
              <span className="text-xs text-slate-500 dark:text-gray-500 whitespace-nowrap transition-colors duration-200">
                {marker.label}
              </span>
            </div>
          ))}
        </div>

        {/* Event markers */}
        <div className="relative h-16">
          {events.map((event, idx) => {
            const position = calculateEventPosition(
              event.timestamp,
              startTime,
              endTime
            );
            const colors = getEventColor(event.type);
            const isTop = idx % 2 === 0;

            return (
              <div
                key={event.id}
                data-testid={`timeline-event-${event.id}`}
                className={`absolute transform -translate-x-1/2 ${
                  isTop ? 'top-0' : 'bottom-0'
                }`}
                style={{ left: `${position}%` }}
                title={`${colors.label}: ${event.content}\n${new Date(
                  event.timestamp
                ).toLocaleString()}`}
              >
                {/* Connector line */}
                <div
                  className={`absolute left-1/2 transform -translate-x-1/2 w-px ${colors.bg} ${
                    isTop ? 'top-full h-4' : 'bottom-full h-4'
                  }`}
                />

                {/* Event dot */}
                <div
                  className={`w-4 h-4 rounded-full ${colors.bg} border-2 border-white dark:border-gray-900 cursor-pointer hover:scale-125 transition-transform`}
                />

                {/* Event label */}
                <div
                  className={`absolute left-1/2 transform -translate-x-1/2 whitespace-nowrap ${
                    isTop ? 'bottom-full mb-1' : 'top-full mt-1'
                  }`}
                >
                  <span className={`text-xs ${colors.text} font-medium`}>
                    {event.toolName || colors.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Summary */}
      <div className="mt-8 flex items-center justify-between text-xs text-slate-500 dark:text-gray-500 transition-colors duration-200">
        <span>
          {events.length} event{events.length !== 1 ? 's' : ''}
        </span>
        <span>
          Duration:{' '}
          {Math.round(
            (endTime.getTime() - startTime.getTime()) / 1000
          )}
          s
        </span>
      </div>
    </div>
  );
}

export default SessionTimeline;
