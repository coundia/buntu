import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';

type InternetStatus = 'available' | 'unconfirmed' | 'offline';

const labels: Record<InternetStatus, string> = {
  available: 'Internet disponible',
  unconfirmed: 'Accès Internet non confirmé',
  offline: 'Réseau déconnecté',
};

export function InternetStatusDot(props: { refreshKey?: number; onRefresh?: () => void; showRefresh?: boolean }) {
  const [status, setStatus] = createSignal<InternetStatus>('unconfirmed');
  let probeController: AbortController | undefined;
  let mounted = false;

  const checkInternet = () => {
      if (probeController) probeController.abort();
      probeController = undefined;

      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }
      setStatus('unconfirmed');

      const controller = typeof AbortController === 'undefined' ? undefined : new AbortController();
      probeController = controller;
      const timeout = window.setTimeout(() => {
        if (probeController !== controller) return;
        setStatus('offline');
        probeController = undefined;
        if (controller) controller.abort();
      }, 5_000);

      void fetch(`https://speed.cloudflare.com/__down?bytes=0&check=${Date.now()}`, {
        credentials: 'omit',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined,
      }).then(
        response => {
          window.clearTimeout(timeout);
          if (probeController !== controller) return;
          probeController = undefined;
          setStatus(response.ok ? 'available' : 'offline');
        },
        () => {
          window.clearTimeout(timeout);
          if (probeController !== controller) return;
          probeController = undefined;
          setStatus('offline');
        },
      );
  };

  createEffect(() => {
    const refreshKey = props.refreshKey || 0;
    if (mounted && refreshKey > 0) checkInternet();
  });

  onMount(() => {
    mounted = true;
    window.addEventListener('online', checkInternet);
    window.addEventListener('offline', checkInternet);
    const interval = window.setInterval(checkInternet, 30_000);
    checkInternet();

    onCleanup(() => {
      window.removeEventListener('online', checkInternet);
      window.removeEventListener('offline', checkInternet);
      window.clearInterval(interval);
      if (probeController) probeController.abort();
      mounted = false;
    });
  });

  return (
    <span class="buntu-internet-indicator">
      <span
        class="buntu-internet-status"
        data-status={status()}
        role="img"
        aria-label={labels[status()]}
        title={labels[status()]}
      />
      <Show when={props.showRefresh}>
        <button
          type="button"
          id="home-internet-refresh"
          class="buntu-internet-refresh"
          tabindex="-1"
          aria-label="Revérifier la connexion Internet"
          title="Revérifier la connexion Internet"
          onClick={() => props.onRefresh?.()}
        >↻</button>
      </Show>
    </span>
  );
}
