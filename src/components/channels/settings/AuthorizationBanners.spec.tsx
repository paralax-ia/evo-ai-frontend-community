import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AuthorizationBanners from './AuthorizationBanners';

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock('@/contexts/GlobalConfigContext', () => ({
  useGlobalConfig: () => ({
    wpAppId: 'wp-app-id',
    wpWhatsappConfigId: 'wp-config-id',
    fbApiVersion: 'v21.0',
  }),
}));

vi.mock('@/services/channels/inboxesService', () => ({
  default: {
    syncWhatsappSubscription: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('@/services/channels/channelsService', () => ({
  default: {
    reauthorizeFacebookPage: vi.fn(),
  },
}));

vi.mock('@/services/channels/whatsappService', () => ({
  default: {
    exchangeCode: vi.fn(),
  },
}));

vi.mock('@/services/channels/instagramService', () => ({
  default: {
    generateAuthorization: vi.fn(),
  },
}));

vi.mock('@/services/channels/emailOauthService', () => ({
  default: {
    generateGoogleAuthorization: vi.fn(),
    generateMicrosoftAuthorization: vi.fn(),
  },
}));

import InboxesService from '@/services/channels/inboxesService';

describe('AuthorizationBanners', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(InboxesService.syncWhatsappSubscription).mockResolvedValue(undefined as never);
  });

  it('renders the expired WhatsApp Cloud alert banner with reconnect and resubscribe actions when reauthorization is required', () => {
    // Business Rule: When a WhatsApp Cloud inbox requires reauthorization, admins must see
    // an alert banner with reconnect and webhook resubscribe actions so they can recover the channel.
    const inbox = {
      id: '1423d898-dd31-4c12-9c45-89ebc70ac980',
      channel_type: 'Channel::Whatsapp',
      provider: 'whatsapp_cloud',
      reauthorization_required: true,
      provider_config: {
        phone_number_id: '123456',
        waba_id: '654321',
      },
    };

    render(<AuthorizationBanners inbox={inbox} onReauthorize={vi.fn()} />);

    expect(screen.getByText('settings.authorizationBanners.whatsapp.title')).toBeInTheDocument();
    expect(screen.getByText('settings.authorizationBanners.whatsapp.description')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'settings.authorizationBanners.whatsapp.button' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'settings.authorizationBanners.success.syncSubscription' }),
    ).toBeInTheDocument();
  });

  it('opens the Evo Hub public_link when reconnecting a Hub-managed WhatsApp Cloud channel that requires reauthorization', () => {
    // Business Rule: Hub-managed WhatsApp Cloud channels cannot use the native Meta SDK reconnect;
    // clicking reconnect must open the Hub public_link even while reauthorization_required is true.
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const hubLink = 'https://hub.example.com/connect/abc';
    const inbox = {
      id: '1423d898-dd31-4c12-9c45-89ebc70ac980',
      channel_type: 'Channel::Whatsapp',
      provider: 'whatsapp_cloud',
      reauthorization_required: true,
      provider_config: {
        evolution_hub: {
          channel_id: 'hub-1',
          public_link: hubLink,
        },
      },
    };

    render(<AuthorizationBanners inbox={inbox} onReauthorize={vi.fn()} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'settings.authorizationBanners.whatsapp.button' }),
    );

    expect(openSpy).toHaveBeenCalledWith(hubLink, '_blank', 'noopener,noreferrer');
    openSpy.mockRestore();
  });

  it('calls syncWhatsappSubscription when clicking resubscribe webhook on an expired WhatsApp Cloud banner', async () => {
    // Business Rule: Admins must be able to trigger webhook resubscription directly from the
    // expired WhatsApp Cloud banner using the inbox identifier.
    const inbox = {
      id: '1423d898-dd31-4c12-9c45-89ebc70ac980',
      channel_type: 'Channel::Whatsapp',
      provider: 'whatsapp_cloud',
      reauthorization_required: true,
      provider_config: {
        phone_number_id: '123456',
        waba_id: '654321',
      },
    };

    render(<AuthorizationBanners inbox={inbox} onReauthorize={vi.fn()} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'settings.authorizationBanners.success.syncSubscription' }),
    );

    await waitFor(() => {
      expect(InboxesService.syncWhatsappSubscription).toHaveBeenCalledWith(inbox.id);
    });
  });

  it('renders the active success banner with reconnect button when reauthorization is not required', () => {
    // Business Rule: Healthy WhatsApp Cloud channels continue showing the active status banner
    // with the reconnect action available.
    const inbox = {
      id: '1423d898-dd31-4c12-9c45-89ebc70ac980',
      channel_type: 'Channel::Whatsapp',
      provider: 'whatsapp_cloud',
      reauthorization_required: false,
      provider_config: {
        phone_number_id: '123456',
        waba_id: '654321',
      },
    };

    render(<AuthorizationBanners inbox={inbox} onReauthorize={vi.fn()} />);

    expect(
      screen.getByText('settings.authorizationBanners.success.connectedWith:{"provider":"WhatsApp"}'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'settings.authorizationBanners.success.reconnect' }),
    ).toBeInTheDocument();
  });
});
