// Dev-only Reticle wiring — describes the app's testable surface for the agent.
import { registerCapabilities } from '@reticlehq/react';

registerCapabilities({
  testids: [
    'nav-dashboard', 'nav-causes', 'nav-upload', 'nav-explorer', 'nav-trends',
    'nav-autoresponder', 'nav-chat', 'nav-responses', 'nav-custom',
    'nav-reports', 'nav-settings', 'login-email', 'login-password',
    'login-submit', 'signup-submit',
  ],
  signals: [],
  stores: [],
});
