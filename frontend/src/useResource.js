import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

export function useResource(path, interval = 0, scope = null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!path) return;
    let active = true;
    let timer;

    function scheduleNext() {
      if (!active || !interval) return;
      if (typeof document !== "undefined" && document.hidden) return;
      timer = setTimeout(load, interval);
    }

    async function load() {
      try {
        const data = await api(path);
        if (active) setResult({ path, scope, attempt, data });
      } catch (error) {
        if (active) setResult((previous) => ({
          path, scope, attempt, error,
          data: previous?.path === path && previous.scope === scope ? previous.data : undefined,
        }));
      } finally {
        scheduleNext();
      }
    }

    function onVisibilityChange() {
      if (!active || !interval) return;
      clearTimeout(timer);
      if (!document.hidden) load();
    }

    if (interval && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
      if (interval && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }, [path, scope, attempt, interval]);

  const current = result && result.path === path && result.scope === scope ? result : null;
  const loading = Boolean(path) && current?.attempt !== attempt;
  return { data: current?.data, error: loading ? null : current?.error, loading, reload };
}
