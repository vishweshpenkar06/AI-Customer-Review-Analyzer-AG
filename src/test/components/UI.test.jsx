import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Modal } from '../../components/UI/Modal';
import { SentimentBadge } from '../../components/UI/SentimentBadge';
import { EmptyState } from '../../components/UI/EmptyState';
import { StatCard } from '../../components/UI/StatCard';

describe('Modal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <Modal open={false} onClose={() => {}} title="Test Modal">
        <p>Content</p>
      </Modal>
    );
    expect(container.innerHTML).toBe('');
  });

  it('renders when open', () => {
    render(
      <Modal open={true} onClose={() => {}} title="Test Modal">
        <p>Modal content</p>
      </Modal>
    );
    expect(screen.getByText('Test Modal')).toBeDefined();
    expect(screen.getByText('Modal content')).toBeDefined();
  });

  it('calls onClose when clicking overlay', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal open={true} onClose={onClose} title="Test">
        <p>Content</p>
      </Modal>
    );
    const overlay = container.firstChild;
    fireEvent.click(overlay);
    expect(onClose).toHaveBeenCalled();
  });

  it('calls onClose when clicking X button', () => {
    const onClose = vi.fn();
    render(
      <Modal open={true} onClose={onClose} title="Test">
        <p>Content</p>
      </Modal>
    );
    fireEvent.click(screen.getByText('✕'));
    expect(onClose).toHaveBeenCalled();
  });

  it('does not close when clicking content area', () => {
    const onClose = vi.fn();
    render(
      <Modal open={true} onClose={onClose} title="Test">
        <p>Content</p>
      </Modal>
    );
    fireEvent.click(screen.getByText('Content'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('renders without title', () => {
    render(
      <Modal open={true} onClose={() => {}}>
        <p>No title content</p>
      </Modal>
    );
    expect(screen.getByText('No title content')).toBeDefined();
  });
});

describe('SentimentBadge', () => {
  it('renders positive badge', () => {
    render(<SentimentBadge label="positive" />);
    expect(screen.getByText(/Positive/)).toBeDefined();
  });

  it('renders neutral badge', () => {
    render(<SentimentBadge label="neutral" />);
    expect(screen.getByText(/Neutral/)).toBeDefined();
  });

  it('renders negative badge', () => {
    render(<SentimentBadge label="negative" />);
    expect(screen.getByText(/Negative/)).toBeDefined();
  });

  it('defaults to neutral for unknown label', () => {
    render(<SentimentBadge label="unknown" />);
    expect(screen.getByText(/Neutral/)).toBeDefined();
  });

  it('renders with xs size', () => {
    const { container } = render(<SentimentBadge label="positive" size="xs" />);
    const badge = container.querySelector('.badge');
    expect(badge.style.fontSize).toBe('0.65rem');
  });

  it('renders with default sm size', () => {
    const { container } = render(<SentimentBadge label="positive" />);
    const badge = container.querySelector('.badge');
    expect(badge.style.fontSize).toBe('');
  });
});

describe('EmptyState', () => {
  it('renders title and description', () => {
    render(
      <EmptyState icon="🔍" title="No data" description="Upload something" />
    );
    expect(screen.getByText('No data')).toBeDefined();
    expect(screen.getByText('Upload something')).toBeDefined();
  });

  it('renders action button when provided', () => {
    const action = vi.fn();
    render(
      <EmptyState title="Empty" description="Nothing here" action={action} actionLabel="Go" />
    );
    const btn = screen.getByText('Go');
    fireEvent.click(btn);
    expect(action).toHaveBeenCalled();
  });

  it('does not render button when no action', () => {
    const { container } = render(
      <EmptyState title="Empty" description="Nothing" />
    );
    expect(container.querySelector('button')).toBeNull();
  });

  it('uses default action label when not provided', () => {
    render(
      <EmptyState title="Empty" description="Nothing" action={() => {}} />
    );
    expect(screen.getByText('Get Started')).toBeDefined();
  });
});

describe('StatCard', () => {
  it('renders value and label', () => {
    render(<StatCard icon="📊" label="Score" value={85} />);
    expect(screen.getByText('85')).toBeDefined();
    expect(screen.getByText('Score')).toBeDefined();
  });

  it('renders trend arrow for positive trend', () => {
    render(<StatCard icon="📊" label="Score" value={85} trend={12} />);
    expect(screen.getByText(/↑/)).toBeDefined();
    expect(screen.getByText(/12%/)).toBeDefined();
  });

  it('renders trend arrow for negative trend', () => {
    render(<StatCard icon="📊" label="Score" value={85} trend={-5} />);
    expect(screen.getByText(/↓/)).toBeDefined();
    expect(screen.getByText(/5%/)).toBeDefined();
  });

  it('renders dash when value is null', () => {
    render(<StatCard icon="📊" label="Score" value={null} />);
    expect(screen.getByText('—')).toBeDefined();
  });

  it('renders trend label when provided', () => {
    render(<StatCard icon="📊" label="Score" value={85} trendLabel="vs last week" />);
    expect(screen.getByText('vs last week')).toBeDefined();
  });

  it('renders accent bar when accent prop is true', () => {
    const { container } = render(<StatCard icon="📊" label="Score" value={85} accent />);
    expect(container.querySelector('[style*="gradient-accent"]')).toBeDefined();
  });
});
