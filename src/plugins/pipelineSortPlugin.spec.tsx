import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useState } from 'react';
import { PluginHostProvider, PluginSlot } from '@/plugin-host';
import { __resetPluginHostForTests } from '@/plugin-host/test-utils';
import type { PipelineItem } from '@/types/analytics';
import {
  sortPipelineItems,
  resolvePipelineItemTimestamp,
  type PipelineSortDirection,
} from '@/utils/pipelineSort';
import {
  registerPipelineSortPlugin,
  PIPELINE_SORT_STORAGE_KEY,
} from './pipelineSortPlugin';

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({
    t: (key: string, fallback?: string) => fallback ?? key,
  }),
}));

function makeItem(overrides: Partial<PipelineItem> & { id: string }): PipelineItem {
  return {
    pipeline_id: 'pipe-1',
    pipeline_stage_id: 'stage-1',
    stage_id: 'stage-1',
    item_id: overrides.id,
    type: 'conversation',
    is_lead: false,
    entered_at: 1_700_000_000,
    days_in_pipeline: 1,
    days_in_current_stage: 1,
    created_at: 1_700_000_000,
    ...overrides,
  };
}

function ToolbarHarness({ initialUrl = '/pipelines/pipe-1' }: { initialUrl?: string }) {
  const [sortDirection, setSortDirection] = useState<PipelineSortDirection>('default');
  return (
    <PluginHostProvider>
      <MemoryRouter initialEntries={[initialUrl]}>
        <div data-testid="current-direction">{sortDirection}</div>
        <PluginSlot
          id="pipeline.toolbar.actions"
          componentProps={{
            pipelineId: 'pipe-1',
            sortDirection,
            setSortDirection,
          }}
        />
      </MemoryRouter>
    </PluginHostProvider>
  );
}

describe('sortPipelineItems (SPEC-029)', () => {
  it('Business Rule: desc orders cards by most recent conversation.last_activity_at first without mutating input', () => {
    const older = makeItem({
      id: 'item-old',
      conversation: {
        id: 1,
        display_id: 1,
        status: 'open',
        last_activity_at: 1_700_000_100,
      } as PipelineItem['conversation'],
    });
    const newer = makeItem({
      id: 'item-new',
      conversation: {
        id: 2,
        display_id: 2,
        status: 'open',
        last_activity_at: 1_700_000_900,
      } as PipelineItem['conversation'],
    });
    const input = [older, newer];

    const result = sortPipelineItems(input, 'desc');

    expect(result.map(i => i.id)).toEqual(['item-new', 'item-old']);
    expect(input.map(i => i.id)).toEqual(['item-old', 'item-new']);
  });

  it('Business Rule: asc orders cards from oldest to most recent', () => {
    const older = makeItem({ id: 'item-old', entered_at: 1_700_000_100 });
    const newer = makeItem({ id: 'item-new', entered_at: 1_700_000_900 });

    const result = sortPipelineItems([newer, older], 'asc');

    expect(result.map(i => i.id)).toEqual(['item-old', 'item-new']);
  });

  it('Business Rule: default preserves original API order', () => {
    const first = makeItem({ id: 'a', entered_at: 1_700_000_500 });
    const second = makeItem({ id: 'b', entered_at: 1_700_000_100 });

    const result = sortPipelineItems([first, second], 'default');

    expect(result.map(i => i.id)).toEqual(['a', 'b']);
  });

  it('Business Rule: falls back to updated_at -> entered_at -> created_at -> 0 for leads without conversation', () => {
    const leadWithUpdatedAt = makeItem({
      id: 'lead-1',
      type: 'contact',
      is_lead: true,
      updated_at: '2026-12-17T12:00:00Z',
      entered_at: 1_700_000_100,
    });
    const leadWithEnteredAtOnly = makeItem({
      id: 'lead-2',
      type: 'contact',
      is_lead: true,
      entered_at: 1_700_000_500,
    });
    const emptyItem = makeItem({
      id: 'lead-3',
      type: 'contact',
      is_lead: true,
      entered_at: undefined as unknown as number,
      created_at: undefined as unknown as number,
    });

    expect(resolvePipelineItemTimestamp(leadWithUpdatedAt)).toBe(
      Date.parse('2026-12-17T12:00:00Z'),
    );
    expect(resolvePipelineItemTimestamp(leadWithEnteredAtOnly)).toBe(1_700_000_500 * 1000);
    expect(resolvePipelineItemTimestamp(emptyItem)).toBe(0);

    const sorted = sortPipelineItems(
      [emptyItem, leadWithEnteredAtOnly, leadWithUpdatedAt],
      'desc',
    );
    expect(sorted.map(i => i.id)).toEqual(['lead-1', 'lead-2', 'lead-3']);
  });

  it('Business Rule: ties in timestamp are broken deterministically by item id', () => {
    const itemB = makeItem({ id: 'card-b', entered_at: 1_700_000_500 });
    const itemA = makeItem({ id: 'card-a', entered_at: 1_700_000_500 });

    const sorted = sortPipelineItems([itemB, itemA], 'desc');

    expect(sorted.map(i => i.id)).toEqual(['card-a', 'card-b']);
  });
});

describe('pipelineSortPlugin (SPEC-029)', () => {
  beforeEach(() => {
    __resetPluginHostForTests();
    window.localStorage.clear();
  });

  it('Business Rule: defaults to desc (most recent first) when plugin is mounted without prior preference', () => {
    registerPipelineSortPlugin();

    render(<ToolbarHarness />);

    expect(screen.getByTestId('current-direction').textContent).toBe('desc');
    expect(screen.getByRole('button', { name: /Mais recentes/i })).toBeTruthy();
  });

  it('Business Rule: toggles between desc and asc on click and persists preference in localStorage', () => {
    registerPipelineSortPlugin();

    render(<ToolbarHarness />);

    const toggleButton = screen.getByRole('button', { name: /Mais recentes/i });
    fireEvent.click(toggleButton);

    expect(screen.getByTestId('current-direction').textContent).toBe('asc');
    expect(window.localStorage.getItem(PIPELINE_SORT_STORAGE_KEY)).toBe('asc');
    expect(screen.getByRole('button', { name: /Mais antigos/i })).toBeTruthy();
  });

  it('Business Rule: restores asc preference from URL query param ?sort=asc', () => {
    registerPipelineSortPlugin();

    render(<ToolbarHarness initialUrl="/pipelines/pipe-1?sort=asc" />);

    expect(screen.getByTestId('current-direction').textContent).toBe('asc');
  });
});
