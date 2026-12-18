import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown } from 'lucide-react';
import { Button } from '@evoapi/design-system';
import { useLanguage } from '@/hooks/useLanguage';
import { registerPlugin, type PluginSlotComponentProps } from '@/plugin-host';
import type { PipelineSortDirection } from '@/utils/pipelineSort';

export const PIPELINE_SORT_PLUGIN_ID = 'paralax.pipeline-sort';
export const PIPELINE_SORT_STORAGE_KEY = 'evo.pipeline.sortDirection';

interface PipelineToolbarSortProps extends PluginSlotComponentProps {
  pipelineId?: string;
  sortDirection?: PipelineSortDirection;
  setSortDirection?: (direction: PipelineSortDirection) => void;
}

function isValidSortDirection(value: string | null): value is 'desc' | 'asc' {
  return value === 'desc' || value === 'asc';
}

function readStoredSortDirection(): 'desc' | 'asc' {
  try {
    const stored = window.localStorage.getItem(PIPELINE_SORT_STORAGE_KEY);
    if (isValidSortDirection(stored)) return stored;
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return 'desc';
}

function writeStoredSortDirection(direction: 'desc' | 'asc'): void {
  try {
    window.localStorage.setItem(PIPELINE_SORT_STORAGE_KEY, direction);
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}

function PipelineToolbarSortControl({
  sortDirection = 'default',
  setSortDirection,
}: PipelineToolbarSortProps) {
  const { t } = useLanguage('pipelines');
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSort = searchParams.get('sort');

  useEffect(() => {
    if (!setSortDirection) return;
    const resolved: 'desc' | 'asc' = isValidSortDirection(urlSort)
      ? urlSort
      : readStoredSortDirection();
    if (sortDirection !== resolved) {
      setSortDirection(resolved);
    }
  }, [urlSort, sortDirection, setSortDirection]);

  if (!setSortDirection) return null;

  const activeDirection: 'desc' | 'asc' = sortDirection === 'asc' ? 'asc' : 'desc';

  const handleToggleSort = () => {
    const nextDirection: 'desc' | 'asc' = activeDirection === 'desc' ? 'asc' : 'desc';
    setSortDirection(nextDirection);
    writeStoredSortDirection(nextDirection);
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        next.set('sort', nextDirection);
        return next;
      },
      { replace: true },
    );
  };

  const label =
    activeDirection === 'desc'
      ? t('kanban.sort.newestFirst', 'Mais recentes primeiro')
      : t('kanban.sort.oldestFirst', 'Mais antigos primeiro');

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleToggleSort}
      className="h-9 gap-2 whitespace-nowrap"
      title={t('kanban.sort.tooltip', 'Ordenar cards por data da última atividade')}
    >
      <ArrowUpDown className="w-4 h-4" />
      <span>{label}</span>
    </Button>
  );
}

export function registerPipelineSortPlugin(): void {
  registerPlugin({
    id: PIPELINE_SORT_PLUGIN_ID,
    slots: {
      'pipeline.toolbar.actions': [
        {
          id: `${PIPELINE_SORT_PLUGIN_ID}:toolbar-sort`,
          order: 10,
          component: PipelineToolbarSortControl,
        },
      ],
    },
  });
}
