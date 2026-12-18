import type { PipelineItem } from '@/types/analytics';

export type PipelineSortDirection = 'default' | 'desc' | 'asc';

export interface PipelineToolbarSlotContext {
  pipelineId?: string;
  sortDirection: PipelineSortDirection;
  setSortDirection: (direction: PipelineSortDirection) => void;
}

/**
 * Normalizes a numeric epoch (seconds or milliseconds) or ISO-8601 string
 * into epoch milliseconds. Returns null when the value is absent or invalid.
 */
function parseTimestampMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    // Values below 1e12 are Unix timestamps in seconds; convert to milliseconds.
    return value < 1_000_000_000_000 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return null;
}

/**
 * Resolves the temporal reference (epoch ms) for a PipelineItem following
 * SPEC-029 precedence: conversation.last_activity_at -> updated_at ->
 * entered_at -> created_at -> 0.
 */
export function resolvePipelineItemTimestamp(item: PipelineItem): number {
  const conversation = item.conversation as
    | (PipelineItem['conversation'] & { last_activity_at?: number | string | null })
    | undefined;
  const itemWithUpdatedAt = item as PipelineItem & { updated_at?: number | string | null };

  return (
    parseTimestampMs(conversation?.last_activity_at) ??
    parseTimestampMs(itemWithUpdatedAt.updated_at) ??
    parseTimestampMs(item.entered_at) ??
    parseTimestampMs(item.created_at) ??
    0
  );
}

/**
 * Returns a new array of PipelineItems sorted by temporal reference.
 * Never mutates the input array. Breaks ties deterministically by item id.
 */
export function sortPipelineItems(
  items: PipelineItem[],
  direction: PipelineSortDirection,
): PipelineItem[] {
  if (direction === 'default' || items.length <= 1) {
    return items.slice();
  }

  return items.slice().sort((a, b) => {
    const diff = resolvePipelineItemTimestamp(a) - resolvePipelineItemTimestamp(b);
    if (diff !== 0) {
      return direction === 'desc' ? -diff : diff;
    }
    return String(a.id).localeCompare(String(b.id));
  });
}
