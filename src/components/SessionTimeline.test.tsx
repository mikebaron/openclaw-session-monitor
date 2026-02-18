import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  SessionTimeline,
  getEventColor,
  parseTimelineEvents,
  formatTimelineTime,
  calculateEventPosition,
  getTimeMarkers,
} from './SessionTimeline';
import { type SessionDetailResponse, type ParsedMessage } from '@/hooks/useSessionDetail';

// Mock session detail data
const createMockMessage = (
  id: string,
  role: 'user' | 'assistant' | 'tool' | 'system',
  content: string,
  timestamp: string,
  toolName?: string
): ParsedMessage => ({
  id,
  role,
  content,
  timestamp,
  toolName,
});

const mockSessionDetail: SessionDetailResponse = {
  sessionId: 'test-session-123',
  createdAt: '2026-02-17T10:00:00Z',
  model: 'claude-sonnet-4-5',
  agentName: 'main',
  messageCount: 4,
  messages: [
    createMockMessage('msg-1', 'user', 'Hello, can you help me?', '2026-02-17T10:00:00Z'),
    createMockMessage('msg-2', 'assistant', 'Of course! How can I assist you today?', '2026-02-17T10:00:05Z'),
    createMockMessage('msg-3', 'tool', 'Tool result: success', '2026-02-17T10:00:10Z', 'exec'),
    createMockMessage('msg-4', 'assistant', 'I executed the command successfully.', '2026-02-17T10:00:15Z'),
  ],
};

describe('SessionTimeline', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-17T10:01:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Component rendering', () => {
    it('renders with data-testid="session-timeline"', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(screen.getByTestId('session-timeline')).toBeInTheDocument();
    });

    it('accepts sessionDetail prop matching SessionDetailResponse type', () => {
      const { container } = render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(container).toBeInTheDocument();
    });

    it('renders horizontal timeline with time markers', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      // Should have time markers displayed
      const timeline = screen.getByTestId('session-timeline');
      expect(timeline).toBeInTheDocument();
      // Time markers are visible
      expect(timeline.textContent).toMatch(/\d{1,2}:\d{2}/);
    });

    it('renders timeline header', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(screen.getByText('Session Timeline')).toBeInTheDocument();
    });

    it('renders legend with all event types', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      // Legend has all event types (note: there may be multiple instances due to event labels)
      expect(screen.getAllByText('User').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Assistant').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Tool').length).toBeGreaterThanOrEqual(1);
    });

    it('renders event count in summary', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(screen.getByText('4 events')).toBeInTheDocument();
    });

    it('renders duration in summary', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(screen.getByText(/Duration:/)).toBeInTheDocument();
    });
  });

  describe('Message styling', () => {
    it('displays user messages with blue styling', () => {
      const userOnlyDetail: SessionDetailResponse = {
        ...mockSessionDetail,
        messages: [createMockMessage('user-1', 'user', 'Hello', '2026-02-17T10:00:00Z')],
        messageCount: 1,
      };
      render(<SessionTimeline sessionDetail={userOnlyDetail} />);
      const event = screen.getByTestId('timeline-event-user-1');
      expect(event).toBeInTheDocument();
      // Check for blue dot inside
      const blueDot = event.querySelector('.bg-blue-500');
      expect(blueDot).toBeInTheDocument();
    });

    it('displays assistant messages with purple styling', () => {
      const assistantOnlyDetail: SessionDetailResponse = {
        ...mockSessionDetail,
        messages: [createMockMessage('asst-1', 'assistant', 'Hello', '2026-02-17T10:00:00Z')],
        messageCount: 1,
      };
      render(<SessionTimeline sessionDetail={assistantOnlyDetail} />);
      const event = screen.getByTestId('timeline-event-asst-1');
      expect(event).toBeInTheDocument();
      const purpleDot = event.querySelector('.bg-purple-500');
      expect(purpleDot).toBeInTheDocument();
    });

    it('displays tool calls with green styling', () => {
      const toolOnlyDetail: SessionDetailResponse = {
        ...mockSessionDetail,
        messages: [createMockMessage('tool-1', 'tool', 'Result', '2026-02-17T10:00:00Z', 'exec')],
        messageCount: 1,
      };
      render(<SessionTimeline sessionDetail={toolOnlyDetail} />);
      const event = screen.getByTestId('timeline-event-tool-1');
      expect(event).toBeInTheDocument();
      const greenDot = event.querySelector('.bg-green-500');
      expect(greenDot).toBeInTheDocument();
    });

    it('displays system messages with gray styling', () => {
      const systemOnlyDetail: SessionDetailResponse = {
        ...mockSessionDetail,
        messages: [createMockMessage('sys-1', 'system', 'System prompt', '2026-02-17T10:00:00Z')],
        messageCount: 1,
      };
      render(<SessionTimeline sessionDetail={systemOnlyDetail} />);
      const event = screen.getByTestId('timeline-event-sys-1');
      expect(event).toBeInTheDocument();
      const grayDot = event.querySelector('.bg-gray-500');
      expect(grayDot).toBeInTheDocument();
    });
  });

  describe('Timeline events', () => {
    it('each timeline event has data-testid="timeline-event-{id}"', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(screen.getByTestId('timeline-event-msg-1')).toBeInTheDocument();
      expect(screen.getByTestId('timeline-event-msg-2')).toBeInTheDocument();
      expect(screen.getByTestId('timeline-event-msg-3')).toBeInTheDocument();
      expect(screen.getByTestId('timeline-event-msg-4')).toBeInTheDocument();
    });

    it('each timeline event shows timestamp on hover via title attribute', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      const event = screen.getByTestId('timeline-event-msg-1');
      expect(event).toHaveAttribute('title');
      expect(event.getAttribute('title')).toContain('2026');
    });

    it('shows tool name for tool events', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(screen.getByText('exec')).toBeInTheDocument();
    });
  });

  describe('Empty state', () => {
    it('renders empty state when messages array is empty', () => {
      const emptyDetail: SessionDetailResponse = {
        ...mockSessionDetail,
        messages: [],
        messageCount: 0,
      };
      render(<SessionTimeline sessionDetail={emptyDetail} />);
      expect(screen.getByText('No timeline events')).toBeInTheDocument();
      expect(screen.getByText('Session has no messages to display')).toBeInTheDocument();
    });

    it('renders empty state when sessionDetail is null', () => {
      render(<SessionTimeline sessionDetail={null} />);
      expect(screen.getByText('No timeline events')).toBeInTheDocument();
    });

    it('empty state has data-testid="session-timeline"', () => {
      render(<SessionTimeline sessionDetail={null} />);
      expect(screen.getByTestId('session-timeline')).toBeInTheDocument();
    });
  });

  describe('Singular/plural handling', () => {
    it('displays "1 event" for single event', () => {
      const singleEventDetail: SessionDetailResponse = {
        ...mockSessionDetail,
        messages: [createMockMessage('msg-1', 'user', 'Hello', '2026-02-17T10:00:00Z')],
        messageCount: 1,
      };
      render(<SessionTimeline sessionDetail={singleEventDetail} />);
      expect(screen.getByText('1 event')).toBeInTheDocument();
    });

    it('displays "N events" for multiple events', () => {
      render(<SessionTimeline sessionDetail={mockSessionDetail} />);
      expect(screen.getByText('4 events')).toBeInTheDocument();
    });
  });
});

describe('getEventColor', () => {
  it('returns blue colors for user type', () => {
    const colors = getEventColor('user');
    expect(colors.bg).toBe('bg-blue-500');
    expect(colors.border).toBe('border-blue-400');
    expect(colors.text).toContain('text-blue-600');
    expect(colors.label).toBe('User');
  });

  it('returns purple colors for assistant type', () => {
    const colors = getEventColor('assistant');
    expect(colors.bg).toBe('bg-purple-500');
    expect(colors.border).toBe('border-purple-400');
    expect(colors.text).toContain('text-purple-600');
    expect(colors.label).toBe('Assistant');
  });

  it('returns green colors for tool type', () => {
    const colors = getEventColor('tool');
    expect(colors.bg).toBe('bg-green-500');
    expect(colors.border).toBe('border-green-400');
    expect(colors.text).toContain('text-green-600');
    expect(colors.label).toBe('Tool');
  });

  it('returns gray colors for system type', () => {
    const colors = getEventColor('system');
    expect(colors.bg).toBe('bg-gray-500');
    expect(colors.border).toBe('border-gray-400');
    expect(colors.text).toContain('text-gray-600');
    expect(colors.label).toBe('System');
  });
});

describe('parseTimelineEvents', () => {
  it('converts messages to timeline events', () => {
    const messages: ParsedMessage[] = [
      createMockMessage('msg-1', 'user', 'Hello', '2026-02-17T10:00:00Z'),
    ];
    const events = parseTimelineEvents(messages);
    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({
      id: 'msg-1',
      type: 'user',
      timestamp: '2026-02-17T10:00:00Z',
      content: 'Hello',
      toolName: undefined,
    });
  });

  it('truncates long content to 100 characters', () => {
    const longContent = 'A'.repeat(150);
    const messages: ParsedMessage[] = [
      createMockMessage('msg-1', 'user', longContent, '2026-02-17T10:00:00Z'),
    ];
    const events = parseTimelineEvents(messages);
    expect(events[0].content).toBe('A'.repeat(100) + '...');
  });

  it('does not add ellipsis for short content', () => {
    const messages: ParsedMessage[] = [
      createMockMessage('msg-1', 'user', 'Short message', '2026-02-17T10:00:00Z'),
    ];
    const events = parseTimelineEvents(messages);
    expect(events[0].content).toBe('Short message');
  });

  it('includes toolName when present', () => {
    const messages: ParsedMessage[] = [
      createMockMessage('msg-1', 'tool', 'Result', '2026-02-17T10:00:00Z', 'exec'),
    ];
    const events = parseTimelineEvents(messages);
    expect(events[0].toolName).toBe('exec');
  });

  it('returns empty array for empty messages', () => {
    const events = parseTimelineEvents([]);
    expect(events).toEqual([]);
  });
});

describe('formatTimelineTime', () => {
  it('formats ISO timestamp to time string', () => {
    const result = formatTimelineTime('2026-02-17T10:30:45Z');
    // Should contain hours, minutes, seconds
    expect(result).toMatch(/\d{1,2}:\d{2}:\d{2}/);
  });

  it('handles invalid timestamp gracefully', () => {
    const result = formatTimelineTime('invalid');
    expect(result).toBe('invalid');
  });
});

describe('calculateEventPosition', () => {
  it('calculates position as percentage between start and end', () => {
    const start = new Date('2026-02-17T10:00:00Z');
    const end = new Date('2026-02-17T10:00:10Z');
    const position = calculateEventPosition('2026-02-17T10:00:05Z', start, end);
    expect(position).toBe(50);
  });

  it('returns 0 for event at start time', () => {
    const start = new Date('2026-02-17T10:00:00Z');
    const end = new Date('2026-02-17T10:00:10Z');
    const position = calculateEventPosition('2026-02-17T10:00:00Z', start, end);
    expect(position).toBe(0);
  });

  it('returns 100 for event at end time', () => {
    const start = new Date('2026-02-17T10:00:00Z');
    const end = new Date('2026-02-17T10:00:10Z');
    const position = calculateEventPosition('2026-02-17T10:00:10Z', start, end);
    expect(position).toBe(100);
  });

  it('returns 50 when duration is 0 (single event)', () => {
    const time = new Date('2026-02-17T10:00:00Z');
    const position = calculateEventPosition('2026-02-17T10:00:00Z', time, time);
    expect(position).toBe(50);
  });

  it('clamps position to 0-100 range', () => {
    const start = new Date('2026-02-17T10:00:00Z');
    const end = new Date('2026-02-17T10:00:10Z');
    // Event before start
    const positionBefore = calculateEventPosition('2026-02-17T09:00:00Z', start, end);
    expect(positionBefore).toBe(0);
    // Event after end
    const positionAfter = calculateEventPosition('2026-02-17T11:00:00Z', start, end);
    expect(positionAfter).toBe(100);
  });
});

describe('getTimeMarkers', () => {
  it('returns array of markers with position and label', () => {
    const start = new Date('2026-02-17T10:00:00Z');
    const end = new Date('2026-02-17T10:00:10Z');
    const markers = getTimeMarkers(start, end, 3);
    expect(markers).toHaveLength(3);
    expect(markers[0].position).toBe(0);
    expect(markers[1].position).toBe(50);
    expect(markers[2].position).toBe(100);
  });

  it('defaults to 5 markers', () => {
    const start = new Date('2026-02-17T10:00:00Z');
    const end = new Date('2026-02-17T10:00:10Z');
    const markers = getTimeMarkers(start, end);
    expect(markers).toHaveLength(5);
  });

  it('each marker has a label with time', () => {
    const start = new Date('2026-02-17T10:00:00Z');
    const end = new Date('2026-02-17T10:00:10Z');
    const markers = getTimeMarkers(start, end, 3);
    markers.forEach((marker) => {
      expect(marker.label).toMatch(/\d{1,2}:\d{2}:\d{2}/);
    });
  });
});
