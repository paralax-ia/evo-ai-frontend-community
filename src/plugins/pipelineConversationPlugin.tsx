import { FileText, MessageSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { registerPlugin, type PluginSlotComponentProps } from '@/plugin-host';
import type { PipelineItem } from '@/types/analytics';

export const PIPELINE_CONVERSATION_PLUGIN_ID = 'paralax.pipeline-conversation';

interface PipelineCardBodyProps extends PluginSlotComponentProps {
  item?: PipelineItem;
  onOpenConversation?: (uuid: string) => void;
}

interface PipelineItemModalHeaderActionsProps extends PluginSlotComponentProps {
  item?: PipelineItem;
  onClose?: () => void;
  onOpenConversation?: (uuid: string) => void;
}

function toNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function resolveConversationSummary(item: PipelineItem | undefined): string | null {
  if (!item) return null;
  const customFields = (item.custom_fields ?? {}) as Record<string, unknown>;
  return (
    toNonEmptyString(customFields.conversation_summary) ??
    toNonEmptyString(customFields.summary) ??
    toNonEmptyString(customFields.order_summary) ??
    toNonEmptyString(item.notes)
  );
}

function PipelineCardConversationBody({ item, onOpenConversation }: PipelineCardBodyProps) {
  const navigate = useNavigate();
  if (!item) return null;

  const summary = resolveConversationSummary(item);
  const conversationUuid = item.conversation?.uuid;

  if (!summary && !conversationUuid) return null;

  const handleOpenConversation = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!conversationUuid) return;
    if (onOpenConversation) {
      onOpenConversation(conversationUuid);
    } else {
      navigate(`/conversations/${conversationUuid}`);
    }
  };

  return (
    <div className="mb-2.5 space-y-2">
      {summary && (
        <div className="p-2.5 bg-primary/5 rounded-lg border border-primary/15">
          <div className="flex items-center gap-1.5 mb-1">
            <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="text-[11.5px] font-semibold text-primary">
              Resumo da conversa
            </span>
          </div>
          <p className="text-[12px] text-foreground/90 line-clamp-3 leading-relaxed break-words [overflow-wrap:anywhere]">
            {summary}
          </p>
        </div>
      )}

      {conversationUuid && (
        <button
          type="button"
          onClick={handleOpenConversation}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary hover:text-primary/80 transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          <span>Abrir conversa</span>
        </button>
      )}
    </div>
  );
}

function PipelineItemModalOpenConversationAction({
  item,
  onClose,
  onOpenConversation,
}: PipelineItemModalHeaderActionsProps) {
  const navigate = useNavigate();
  const conversationUuid = item?.conversation?.uuid;

  if (!conversationUuid) return null;

  const handleClick = () => {
    onClose?.();
    if (onOpenConversation) {
      onOpenConversation(conversationUuid);
    } else {
      navigate(`/conversations/${conversationUuid}`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary/10 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors whitespace-nowrap"
    >
      <MessageSquare className="w-3.5 h-3.5" />
      Abrir conversa
    </button>
  );
}

function PipelineItemModalSummarySection({ item }: PipelineCardBodyProps) {
  const summary = resolveConversationSummary(item);
  if (!summary) return null;

  return (
    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <div className="flex items-center gap-1.5 mb-1.5">
        <FileText className="w-4 h-4 text-primary shrink-0" />
        <span className="text-xs font-bold uppercase tracking-wide text-primary">
          Resumo da conversa
        </span>
      </div>
      <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
        {summary}
      </p>
    </div>
  );
}

export function registerPipelineConversationPlugin(): void {
  registerPlugin({
    id: PIPELINE_CONVERSATION_PLUGIN_ID,
    slots: {
      'pipeline.card.body': [
        {
          id: `${PIPELINE_CONVERSATION_PLUGIN_ID}:card-body`,
          order: 10,
          component: PipelineCardConversationBody,
        },
      ],
      'pipeline.itemModal.headerActions': [
        {
          id: `${PIPELINE_CONVERSATION_PLUGIN_ID}:modal-open-conversation`,
          order: 10,
          component: PipelineItemModalOpenConversationAction,
        },
      ],
      'pipeline.itemModal.detailsTop': [
        {
          id: `${PIPELINE_CONVERSATION_PLUGIN_ID}:modal-summary`,
          order: 10,
          component: PipelineItemModalSummarySection,
        },
      ],
    },
  });
}
