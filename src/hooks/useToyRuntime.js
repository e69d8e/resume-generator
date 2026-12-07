import { useState, useEffect } from 'react';
import {
  DEFAULT_TOY_CAPABILITIES,
  getToySDK,
  detectToyCapabilities,
  subscribeToyContainer,
  applyToySafeAreaCSS,
  clearToySafeAreaCSS
} from '../utils/toySdk.js';

export function useToyRuntime() {
  const [capabilities, setCapabilities] = useState(() => ({ ...DEFAULT_TOY_CAPABILITIES }));
  const [containerState, setContainerState] = useState(null);

  useEffect(() => {
    if (!getToySDK()) return undefined;

    let alive = true;
    detectToyCapabilities().then((detected) => {
      if (!alive) return;
      setCapabilities(detected);
      if (detected.inToyApp) {
        applyToySafeAreaCSS(null, true);
      }
    });

    const unsubscribeContainer = subscribeToyContainer((nextState) => {
      if (!alive) return;
      setContainerState(nextState);
      applyToySafeAreaCSS(nextState, true);
    });

    return () => {
      alive = false;
      unsubscribeContainer();
      clearToySafeAreaCSS();
    };
  }, []);

  return { capabilities, containerState };
}
