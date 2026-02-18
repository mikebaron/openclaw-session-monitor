/**
 * Tests for SessionDetailModal component
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SessionDetailModal } from './SessionDetailModal';
import { type SessionDetailResponse } from '@/hooks/useSessionDetail';

// Mock the useSessionDetail hook
const mockUseSessionDetail = vi.fn();
vi.mock('@/hooks/useSessionDetail', () => ({
  useSessionDetail: (sessionId: string) => mockUseSessionDetail(sessionId),
  isSessionDetailResponse: vi.fn(),
}));

describe('SessionDetailModal', () => {
  const mockOnClose = vi.fn();

  // Sample session detail for testing
  const mockSessionDetail: SessionDetailResponse = {
    sessionId: 'test-session-123',
    createdAt: '2026-02-16T20:00:00.000Z',
    model: 'claude-sonnet-4-5',
    messageCount: 4,
    agentName: 'main',
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'Hello, how are you?',
        timestamp: '2026-02-16T20:00:01.000Z',
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content: 'I\'m doing well! Here\'s some code:\n\n```javascript\nconst x = 42;\nconsole.log(x);\n```',
        timestamp: '2026-02-16T20:00:02.000Z',
        toolCalls: [
          {
            id: 'tc-1',
            name: 'exec',
            arguments: { command: 'ls -la' },
          },
        ],
        usage: {
          inputTokens: 10,
          outputTokens: 50,
          totalTokens: 60,
          cost: 0.0015,
        },
      },
      {
        id: 'msg-3',
        role: 'tool',
        content: 'file1.txt\nfile2.txt',
        timestamp: '2026-02-16T20:00:03.000Z',
        toolCallId: 'tc-1',
        toolName: 'exec',
      },
      {
        id: 'msg-4',
        role: 'assistant',
        content: 'The directory contains two files.',
        timestamp: '2026-02-16T20:00:04.000Z',
        usage: {
          inputTokens: 20,
          outputTokens: 10,
          totalTokens: 30,
        },
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-16T20:05:00.000Z'));
    // Default mock returns session detail
    mockUseSessionDetail.mockReturnValue({
      sessionDetail: mockSessionDetail,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('props', () => {
    it('should accept sessionId and onClose props', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(mockUseSessionDetail).toHaveBeenCalledWith('test-123');
    });
  });

  describe('modal structure', () => {
    it('should render dark overlay', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const overlay = screen.getByTestId('modal-overlay');
      expect(overlay).toBeInTheDocument();
      // Has theme-aware overlay with dark:bg-black/80 for dark mode
      expect(overlay).toHaveClass('dark:bg-black/80');
    });

    it('should render centered content', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const content = screen.getByTestId('modal-content');
      expect(content).toBeInTheDocument();
      expect(content.parentElement).toHaveClass('flex', 'items-center', 'justify-center');
    });

    it('should have role="dialog" for accessibility', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const overlay = screen.getByTestId('modal-overlay');
      expect(overlay).toHaveAttribute('role', 'dialog');
      expect(overlay).toHaveAttribute('aria-modal', 'true');
    });
  });

  describe('close functionality', () => {
    it('should render close button', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const closeButton = screen.getByTestId('close-button');
      expect(closeButton).toBeInTheDocument();
      expect(closeButton).toHaveAttribute('aria-label', 'Close modal');
    });

    it('should call onClose when close button clicked', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const closeButton = screen.getByTestId('close-button');
      fireEvent.click(closeButton);
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should call onClose when ESC key pressed', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should call onClose when overlay clicked', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const overlay = screen.getByTestId('modal-overlay');
      fireEvent.click(overlay);
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should not call onClose when content clicked', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const content = screen.getByTestId('modal-content');
      fireEvent.click(content);
      expect(mockOnClose).not.toHaveBeenCalled();
    });
  });

  describe('metadata section', () => {
    it('should display session key', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const metadata = screen.getByTestId('metadata-section');
      expect(metadata).toHaveTextContent('test-session-123');
    });

    it('should display model name', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const metadata = screen.getByTestId('metadata-section');
      expect(metadata).toHaveTextContent('claude-sonnet-4-5');
    });

    it('should display message count', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const metadata = screen.getByTestId('metadata-section');
      expect(metadata).toHaveTextContent('4'); // messageCount
    });

    it('should display started time', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const metadata = screen.getByTestId('metadata-section');
      // 5 minutes ago from fake timer
      expect(metadata).toHaveTextContent('5m ago');
    });
  });

  describe('messages list', () => {
    it('should render messages list', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const messagesList = screen.getByTestId('messages-list');
      expect(messagesList).toBeInTheDocument();
    });

    it('should display all messages', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const messageItems = screen.getAllByTestId('message-item');
      expect(messageItems).toHaveLength(4);
    });

    it('should display message content', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.getByText('Hello, how are you?')).toBeInTheDocument();
    });

    it('should handle empty messages array', () => {
      mockUseSessionDetail.mockReturnValue({
        sessionDetail: { ...mockSessionDetail, messages: [], messageCount: 0 },
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      });
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.getByText('No messages in this session yet.')).toBeInTheDocument();
    });
  });

  describe('role icons', () => {
    it('should display user icon for user messages', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const messageItems = screen.getAllByTestId('message-item');
      const userMessage = messageItems.find(item => item.getAttribute('data-role') === 'user');
      expect(userMessage).toBeInTheDocument();
      expect(userMessage?.querySelector('svg')).toBeInTheDocument();
    });

    it('should display assistant icon for assistant messages', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const messageItems = screen.getAllByTestId('message-item');
      const assistantMessages = messageItems.filter(item => item.getAttribute('data-role') === 'assistant');
      expect(assistantMessages).toHaveLength(2);
    });

    it('should display tool icon for tool messages', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const messageItems = screen.getAllByTestId('message-item');
      const toolMessage = messageItems.find(item => item.getAttribute('data-role') === 'tool');
      expect(toolMessage).toBeInTheDocument();
    });
  });

  describe('code blocks', () => {
    it('should render code blocks with syntax highlighting', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const codeBlocks = screen.getAllByTestId('code-block');
      expect(codeBlocks.length).toBeGreaterThan(0);
    });

    it('should preserve language attribute on code blocks', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const codeBlock = screen.getByTestId('code-block');
      expect(codeBlock).toHaveAttribute('data-language', 'javascript');
    });

    it('should have syntax highlighting classes', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const codeBlock = screen.getByTestId('code-block');
      // Check that highlighting was applied (spans with color classes)
      expect(codeBlock.innerHTML).toContain('text-purple-400'); // keyword: const
      expect(codeBlock.innerHTML).toContain('text-yellow-400'); // number: 42
    });
  });

  describe('tool calls display', () => {
    it('should display tool calls for assistant messages', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const toolCalls = screen.getByTestId('tool-calls');
      expect(toolCalls).toBeInTheDocument();
      expect(toolCalls).toHaveTextContent('exec');
    });

    it('should display tool name for tool result messages', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const messageItems = screen.getAllByTestId('message-item');
      const toolMessage = messageItems.find(item => item.getAttribute('data-role') === 'tool');
      expect(toolMessage).toHaveTextContent('exec');
    });
  });

  describe('usage information', () => {
    it('should display usage info when available', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const usageElements = screen.getAllByTestId('message-usage');
      expect(usageElements.length).toBeGreaterThan(0);
    });

    it('should display input/output token counts', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.getByText(/10 in \/ 50 out/)).toBeInTheDocument();
    });

    it('should display cost when available', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.getByText(/\$0\.0015/)).toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('should display loading state', () => {
      mockUseSessionDetail.mockReturnValue({
        sessionDetail: null,
        isLoading: true,
        error: null,
        refetch: vi.fn(),
      });
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.getByTestId('loading-state')).toBeInTheDocument();
      expect(screen.getByText('Loading session...')).toBeInTheDocument();
    });

    it('should show spinner during loading', () => {
      mockUseSessionDetail.mockReturnValue({
        sessionDetail: null,
        isLoading: true,
        error: null,
        refetch: vi.fn(),
      });
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const loadingState = screen.getByTestId('loading-state');
      expect(loadingState.querySelector('.animate-spin')).toBeInTheDocument();
    });
  });

  describe('error state', () => {
    it('should display error state', () => {
      mockUseSessionDetail.mockReturnValue({
        sessionDetail: null,
        isLoading: false,
        error: new Error('Failed to load session'),
        refetch: vi.fn(),
      });
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.getByTestId('error-state')).toBeInTheDocument();
      expect(screen.getByText('Failed to load session')).toBeInTheDocument();
    });
  });

  describe('body scroll lock', () => {
    it('should prevent body scroll when modal is open', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(document.body.style.overflow).toBe('hidden');
    });

    it('should restore body scroll on unmount', () => {
      const { unmount } = render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      unmount();
      expect(document.body.style.overflow).toBe('');
    });
  });

  describe('timeline integration', () => {
    it('should render timeline section', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const timelineSection = screen.getByTestId('timeline-section');
      expect(timelineSection).toBeInTheDocument();
    });

    it('should display Activity Timeline heading', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.getByText('Activity Timeline')).toBeInTheDocument();
    });

    it('should render SessionTimeline component with data-testid', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const timeline = screen.getByTestId('session-timeline');
      expect(timeline).toBeInTheDocument();
    });

    it('should have horizontal scroll container for timeline', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const timelineSection = screen.getByTestId('timeline-section');
      const scrollContainer = timelineSection.querySelector('.overflow-x-auto');
      expect(scrollContainer).toBeInTheDocument();
    });

    it('should render timeline above messages list', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      const timelineSection = screen.getByTestId('timeline-section');
      const messagesList = screen.getByTestId('messages-list');

      // Timeline should appear before messages in the DOM
      const content = screen.getByTestId('modal-content');
      const children = Array.from(content.children);
      const timelineIndex = children.findIndex((el) =>
        el.contains(timelineSection)
      );
      const messagesIndex = children.findIndex((el) =>
        el.contains(messagesList)
      );
      expect(timelineIndex).toBeLessThan(messagesIndex);
    });

    it('should render timeline events for messages', () => {
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      // The timeline should display event dots for each message
      const timelineEvents = screen.getAllByTestId(/^timeline-event-/);
      expect(timelineEvents.length).toBeGreaterThan(0);
    });

    it('should not render timeline section when loading', () => {
      mockUseSessionDetail.mockReturnValue({
        sessionDetail: null,
        isLoading: true,
        error: null,
        refetch: vi.fn(),
      });
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.queryByTestId('timeline-section')).not.toBeInTheDocument();
    });

    it('should not render timeline section on error', () => {
      mockUseSessionDetail.mockReturnValue({
        sessionDetail: null,
        isLoading: false,
        error: new Error('Failed'),
        refetch: vi.fn(),
      });
      render(<SessionDetailModal sessionId="test-123" onClose={mockOnClose} />);
      expect(screen.queryByTestId('timeline-section')).not.toBeInTheDocument();
    });
  });
});
