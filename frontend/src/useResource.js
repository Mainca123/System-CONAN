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
        if (active && interval) timer = setTimeout(load, interval);
      }
    }

    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, scope, attempt, interval]);

  const current = result && result.path === path && result.scope === scope ? result : null;
  const loading = Boolean(path) && current?.attempt !== attempt;
  return { data: current?.data, error: loading ? null : current?.error, loading, reload };
}
