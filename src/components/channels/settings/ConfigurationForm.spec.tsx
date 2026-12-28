import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ConfigurationForm from './ConfigurationForm';

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock('@/contexts/GlobalConfigContext', () => ({
  useGlobalConfig: () => ({}),
}));

vi.mock('@/services/channels/channelConfigurationService', () => ({
  EvolutionApiService: {},
  ZapiService: {},
}));

vi.mock('@/services/channels/inboxesService', () => ({
  default: {},
}));

describe('ConfigurationForm (WhatsApp Cloud API key update)', () => {
  const baseInbox = {
    id: '1423d898-dd31-4c12-9c45-89ebc70ac980',
    channel_type: 'Channel::Whatsapp',
    provider: 'whatsapp_cloud',
    provider_config: {
      phone_number_id: 'phone-123',
      waba_id: 'waba-456',
      business_account_id: 'biz-789',
      webhook_verify_token: 'verify-xyz',
      api_key: 'EAA_OLD_TOKEN',
      access_token: 'EAA_OLD_TOKEN',
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates api_key and access_token while preserving all other provider_config fields', async () => {
    // Business Rule: Manually updating a direct WhatsApp Cloud API key must preserve every
    // existing provider_config field (phone_number_id, waba_id, business_account_id,
    // webhook_verify_token), mirror access_token when already present, and clear the input.
    const onUpdate = vi.fn().mockResolvedValue(undefined);

    render(<ConfigurationForm inboxId={baseInbox.id} inbox={baseInbox} onUpdate={onUpdate} />);

    const input = screen.getByPlaceholderText(
      'settings.configuration.api.keys.placeholder',
    ) as HTMLInputElement;
    const button = screen.getByRole('button', { name: 'settings.configuration.api.keys.update' });

    fireEvent.change(input, { target: { value: '  EAA_NEW_PERM_TOKEN  ' } });
    fireEvent.click(button);

    await waitFor(() => {
      expect(onUpdate).toHaveBeenCalledWith({
        channel: {
          provider_config: {
            phone_number_id: 'phone-123',
            waba_id: 'waba-456',
            business_account_id: 'biz-789',
            webhook_verify_token: 'verify-xyz',
            api_key: 'EAA_NEW_PERM_TOKEN',
            access_token: 'EAA_NEW_PERM_TOKEN',
          },
        },
      });
    });

    expect(input.value).toBe('');
  });

  it('keeps the update button disabled when the token input is blank or whitespace-only', () => {
    // Business Rule: Admins must not be able to overwrite a WhatsApp Cloud token with an empty
    // or whitespace-only value.
    const onUpdate = vi.fn().mockResolvedValue(undefined);

    render(<ConfigurationForm inboxId={baseInbox.id} inbox={baseInbox} onUpdate={onUpdate} />);

    const input = screen.getByPlaceholderText('settings.configuration.api.keys.placeholder');
    const button = screen.getByRole('button', { name: 'settings.configuration.api.keys.update' });

    expect(button).toBeDisabled();

    fireEvent.change(input, { target: { value: '   ' } });
    expect(button).toBeDisabled();
  });

  it('does not render the manual API key update card for Evo Hub-managed channels', () => {
    // Business Rule: Hub-managed WhatsApp Cloud channels authenticate through Evo Hub proxy
    // tokens and must not expose a manual Meta API key override form.
    const hubInbox = {
      ...baseInbox,
      provider_config: {
        evolution_hub: {
          channel_id: 'hub-1',
          channel_token: 'hub-tok',
        },
      },
    };

    render(<ConfigurationForm inboxId={hubInbox.id} inbox={hubInbox} onUpdate={vi.fn()} />);

    expect(screen.queryByPlaceholderText('settings.configuration.api.keys.placeholder')).toBeNull();
    expect(screen.queryByRole('button', { name: 'settings.configuration.api.keys.update' })).toBeNull();
  });
});
