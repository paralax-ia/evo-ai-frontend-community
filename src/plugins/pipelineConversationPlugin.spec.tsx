import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PluginHostProvider, PluginSlot } from '@/plugin-host';
import { __resetPluginHostForTests } from '@/plugin-host/test-utils';
import type { PipelineItem } from '@/types/analytics';
import {
  registerPipelineConversationPlugin,
  resolveConversationSummary,
} from './pipelineConversationPlugin';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function buildItem(overrides: Partial<PipelineItem> = {}): PipelineItem {
  return {
    id: 'item-1',
    pipeline_id: 'pipe-1',
    pipeline_stage_id: 'stage-1',
    stage_id: 'stage-1',
    conversation_id: 'conv-uuid-123',
    type: 'conversation',
    is_lead: false,
    custom_fields: {},
    conversation: {
      id: 'conv-uuid-123',
      uuid: 'conv-uuid-123',
      display_id: 42,
      status: 'open',
    },
    ...overrides,
  } as PipelineItem;
}

describe('pipelineConversationPlugin', () => {
  beforeEach(() => {
    __resetPluginHostForTests();
    mockNavigate.mockReset();
    registerPipelineConversationPlugin();
  });

  it('resolves summary from custom_fields.conversation_summary with priority', () => {
    const item = buildItem({
      notes: 'Fallback note',
      custom_fields: {
        conversation_summary: 'Cliente interessado em café especial 5kg',
        summary: 'Outro resumo',
        order_summary: 'Resumo do pedido',
      },
    });
    expect(resolveConversationSummary(item)).toBe('Cliente interessado em café especial 5kg');
  });

  it('falls back to summary, order_summary, and notes in order', () => {
    expect(
      resolveConversationSummary(buildItem({ custom_fields: { summary: 'Resumo curto' } })),
    ).toBe('Resumo curto');
    expect(
      resolveConversationSummary(buildItem({ custom_fields: { order_summary: '2x Arábica' } })),
    ).toBe('2x Arábica');
    expect(
      resolveConversationSummary(buildItem({ notes: 'Nota manual' })),
    ).toBe('Nota manual');
    expect(resolveConversationSummary(buildItem({ custom_fields: {}, notes: '   ' }))).toBeNull();
  });

  it('renders conversation summary and open-conversation shortcut in pipeline.card.body', () => {
    const onCardClick = vi.fn();
    const onOpenConversation = vi.fn();
    const item = buildItem({
      custom_fields: { conversation_summary: 'Solicitou orçamento B2B para cafeteria.' },
    });

    render(
      <MemoryRouter>
        <PluginHostProvider>
          <div onClick={onCardClick}>
            <PluginSlot
              id="pipeline.card.body"
              componentProps={{ item, onOpenConversation }}
            />
          </div>
        </PluginHostProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Solicitou orçamento B2B para cafeteria.')).toBeTruthy();

    const openBtn = screen.getByRole('button', { name: /abrir conversa/i });
    fireEvent.click(openBtn);

    expect(onOpenConversation).toHaveBeenCalledWith('conv-uuid-123');
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it('renders open-conversation button in pipeline.itemModal.headerActions and closes modal on click', () => {
    const onClose = vi.fn();
    const item = buildItem();

    render(
      <MemoryRouter>
        <PluginHostProvider>
          <PluginSlot
            id="pipeline.itemModal.headerActions"
            componentProps={{ item, onClose }}
          />
        </PluginHostProvider>
      </MemoryRouter>,
    );

    const openBtn = screen.getByRole('button', { name: /abrir conversa/i });
    fireEvent.click(openBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/conversations/conv-uuid-123');
  });

  it('does not render open-conversation button for lead cards without conversation uuid', () => {
    const leadItem = buildItem({
      type: 'contact',
      is_lead: true,
      conversation_id: undefined,
      conversation: undefined,
    });

    render(
      <MemoryRouter>
        <PluginHostProvider>
          <PluginSlot id="pipeline.card.body" componentProps={{ item: leadItem }} />
          <PluginSlot id="pipeline.itemModal.headerActions" componentProps={{ item: leadItem }} />
        </PluginHostProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: /abrir conversa/i })).toBeNull();
  });

  it('renders conversation summary in pipeline.itemModal.detailsTop', () => {
    const item = buildItem({
      custom_fields: { conversation_summary: 'Lead interessado em automação de WhatsApp.' },
    });

    render(
      <MemoryRouter>
        <PluginHostProvider>
          <PluginSlot id="pipeline.itemModal.detailsTop" componentProps={{ item }} />
        </PluginHostProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Resumo da conversa')).toBeTruthy();
    expect(screen.getByText('Lead interessado em automação de WhatsApp.')).toBeTruthy();
  });
});
