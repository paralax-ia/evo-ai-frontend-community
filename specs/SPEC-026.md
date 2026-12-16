---
spec_id: SPEC-026
title: Acesso à Conversa e Resumo no Card de Pipeline via Sistema de Plugins - evo-ai-frontend-community
parent_spec: SPEC-026
repo: paralax-ia/evo-ai-frontend-community
task_id: task-1
wave: 1
branch: agent/spec-026-evo-ai-frontend-community
tasks:
- id: task-1
  wave: 1
  branch: agent/spec-026-evo-ai-frontend-community
  expected_version: N/A
product:
- paralax-platform
capability: customer-relationship-management
status: IN_PROGRESS
---

# SPEC-026: Acesso à Conversa e Resumo no Card de Pipeline via Sistema de Plugins - evo-ai-frontend-community

> **Parent Spec:** `SPEC-026` (SPEC-026-pipeline-card-conversation-link-summary-plugin.md)  
> **Repositório Alvo:** `paralax-ia/evo-ai-frontend-community`  
> **Subtarefa Principal:** `task-1` (Onda 1)  
> **Branch:** `agent/spec-026-evo-ai-frontend-community`  
> **Status:** `IN_PROGRESS`

> [!IMPORTANT]
> Ao abrir o Pull Request via `gh pr create`, inclua obrigatoriamente `Closes #<issue_number>` no corpo do PR para encerramento automático da issue vinculada após o merge.

---

## 1. Contexto e Motivação
Ao entrar em qualquer pipeline no CRM (`evo-ai-frontend-community`) e clicar em um card, a interface abre o modal de detalhes (`EditItemModal`), que não possui ação para acessar a conversa vinculada ao card — o link *"Abrir conversa"* fica oculto apenas no menu `⋮`. Além disso, os cards entram no pipeline sem qualificação da demanda do lead: `ensure_conversation_in_pipeline` cria o card com o campo **"Observações"** (`item.notes`) vazio, e `move_pipeline_item` só era chamado em trocas de estágio enviando apenas `classification.reason` (motivo da troca de etapa), sem registrar o pedido, dúvida ou demanda do cliente.

Para manter o núcleo community do CRM desacoplado e extensível para todos os clientes e pipelines, esta especificação adota a **arquitetura híbrida de plugins** combinada à padronização da qualificação da demanda em `item.notes` (**"Observações"**) e `custom_fields.conversation_summary` em todos os agentes com progressão automática de pipeline:
1. **Onda 1 (`evo-ai-frontend-community`):** Adicionar apenas dois pontos de extensão (`<PluginSlot>`) mínimos e oficiais no core e entregar o botão *"Abrir conversa"* + exibição do resumo via plugin isolado (`registerPlugin`).
2. **Onda 2 (Agentes com progressão automática de pipeline):** Atualizar `anero-cafe-support`, `customer-support-vehicles` e `paralax-support` para incluir `conversation_summary` em `CUSTOM_FIELD_KEYS`, passar o conteúdo atual de `item.notes` ao classificador LLM para consolidação incremental e gravar a qualificação da demanda tanto em `notes` (**"Observações"**) quanto em `custom_fields.conversation_summary` — inclusive quando o card permanece no mesmo estágio (ex.: entrada no pipeline ou novas mensagens de qualificação).

## 2. Escopo e Repositórios Afetados


### `paralax-ia/evo-ai-frontend-community`
- [x] [Onda 1] Adicionar os novos `SlotId`s `pipeline.card.body` e `pipeline.itemModal.headerActions` em `src/plugin-host/types.ts`.
- [x] [Onda 1] Montar `<PluginSlot id="pipeline.card.body" />` em `src/pages/Customer/Pipelines/PipelineKanban.tsx` e `<PluginSlot id="pipeline.itemModal.headerActions" />` em `src/components/pipelines/EditItemModal.tsx`.
- [x] [Onda 1] Criar o plugin isolado `src/plugins/pipelineConversationPlugin.tsx` (registrado em `src/main.tsx`) contendo:
  - Botão *"Abrir conversa"* no cabeçalho do `EditItemModal` (navegando para `/conversations/:uuid` e fechando o modal).
  - Exibição do resumo da conversa no card do pipeline (resolvendo `custom_fields.conversation_summary` ➔ `custom_fields.summary` ➔ `custom_fields.order_summary` ➔ `item.notes`) e atalho rápido *"Abrir conversa"* no card.
- [x] [Onda 1] Cobrir o plugin e os slots com testes unitários (`Vitest` / Testing Library).

## 3. Contratos de Interface


### `paralax-ia/evo-ai-frontend-community`
- **`SlotId` (`src/plugin-host/types.ts`):**
  - `'pipeline.card.body'`: recebe `componentProps = { item: PipelineItem; pipeline?: Pipeline; stage?: PipelineStage; onOpenConversation?: (uuid: string) => void }`.
  - `'pipeline.itemModal.headerActions'`: recebe `componentProps = { item: PipelineItem; onClose?: () => void; onOpenConversation?: (uuid: string) => void }`.
- **Resolução do resumo da conversa (`resolveConversationSummary(item: PipelineItem): string | null`):**
  1. `item.custom_fields?.conversation_summary`
  2. `item.custom_fields?.summary`
  3. `item.custom_fields?.order_summary`
  4. `item.notes`
  - Retorna `null` se nenhum campo possuir texto não-vazio após `.trim()`.

## 4. Critérios de Aceitação (Gherkin)
- **Cenário 1: Acessar a conversa a partir do modal de detalhes do card**
  - **Dado** um card de pipeline vinculado a uma conversa com `conversation.uuid`
  - **Quando** o usuário clicar no card (abrindo o `EditItemModal`) e clicar no botão "Abrir conversa"
  - **Então** o modal deve fechar e a aplicação deve navegar para `/conversations/<uuid>`.

- **Cenário 2: Acessar a conversa diretamente pelo atalho no card do pipeline**
  - **Dado** um card de pipeline vinculado a uma conversa com `conversation.uuid`
  - **Quando** o usuário clicar no atalho "Abrir conversa" no card
  - **Então** a aplicação deve navegar para `/conversations/<uuid>` sem abrir o modal de edição do card.

- **Cenário 3: Exibir o resumo da conversa no card do pipeline**
  - **Dado** um card de pipeline que possua resumo em `custom_fields.conversation_summary`, `custom_fields.summary`, `custom_fields.order_summary` ou `notes`
  - **Quando** o card for renderizado no Kanban
  - **Então** o plugin deve exibir o bloco de resumo da conversa no corpo do card.

- **Cenário 4: Card de lead sem conversa vinculada**
  - **Dado** um card de pipeline do tipo `contact` (`conversation` ausente ou sem `uuid`)
  - **Quando** o card ou o modal de detalhes for renderizado
  - **Então** o botão "Abrir conversa" não deve ser exibido.

- **Cenário 5: Agentes com progressão automática qualificam a demanda em `Observações` (`notes`) e `conversation_summary`**
  - **Dado** uma interação atendida por `anero-cafe-support`, `customer-support-vehicles` ou `paralax-support` com `ENABLE_SALES_PIPELINE=true`
  - **Quando** o classificador de pipeline avaliar a conversa (mesmo que o card permaneça no estágio inicial sem mudar de etapa)
  - **Então** `notes` ("Observações") e `custom_fields["conversation_summary"]` devem ser atualizados no CRM com o resumo consolidado da demanda do cliente e exibidos automaticamente no card do Kanban.

- **Cenário 6: Consolidação incremental sem chamadas redundantes**
  - **Dado** um card de pipeline que já possui `notes` preenchido
  - **Quando** o cliente envia uma nova mensagem que não altera nem o estágio nem a qualificação da demanda
  - **Então** o agente não deve disparar chamada `PATCH` redundante ao CRM.

## 5. Plano de Rollout e Compatibilidade

- **Onda 1:** `evo-ai-frontend-community` (`feat/spec-026-pipeline-conversation-plugin`, PR #6).
