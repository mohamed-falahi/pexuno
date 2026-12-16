import { useCallback, useEffect, useState } from 'react';

/** The browser's "install this app" prompt, when it offers one. */
export function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null);

  useEffect(() => {
    const onPrompt = (event) => {
      event.preventDefault();
      setPromptEvent(event);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!promptEvent) return;
    const event = promptEvent;
    setPromptEvent(null); // a prompt can only be used once
    try {
      await event.prompt();
    } catch {
      // Dismissed or unavailable; nothing to do.
    }
  }, [promptEvent]);

  return { canInstall: Boolean(promptEvent), install };
}
