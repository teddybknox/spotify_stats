import { useCallback, useEffect, useState } from 'react';
import Upload from './components/Upload';
import Dashboard from './components/Dashboard';
import type { ParseResult } from './lib/types';
import { track } from './lib/analytics';
import { deleteSaved, listSaved, loadSaved, saveUpload, type SavedMeta } from './lib/saved';

/** The sample covers Jan 1, 2021 onwards, even if the first play lands on Jan 2 in some time zones. */
const SAMPLE_FIRST_DAY = '2021-01-01';

export default function App() {
  const [data, setData] = useState<ParseResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedMeta[]>([]);

  const refreshSaved = useCallback(() => {
    listSaved().then(setSaved);
  }, []);
  useEffect(refreshSaved, [refreshSaved]);

  const load = (files: File[], save = true, firstDay?: string, source = 'upload') => {
    setLoading(true);
    setError(null);
    const worker = new Worker(new URL('./lib/parse.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      setLoading(false);
      worker.terminate();
      if (e.data.ok) {
        const result: ParseResult = e.data.result;
        if (!result.plays.length) {
          track('Load failed', { source, reason: 'no plays' });
          return setError('That export has no plays in it.');
        }
        track('Load data', { source, format: result.format });
        if (firstDay && firstDay < result.plays[0].day) result.firstDay = firstDay;
        setData(result);
        if (save) {
          const plays = result.plays;
          saveUpload(files, { plays: plays.length, from: plays[0].day, to: plays[plays.length - 1].day }).then(
            refreshSaved,
          );
        }
      } else {
        track('Load failed', { source, reason: 'unreadable' });
        setError(e.data.error);
      }
    };
    worker.onerror = (e) => {
      setLoading(false);
      worker.terminate();
      track('Load failed', { source, reason: 'error' });
      setError(e.message || 'Something went wrong reading that file.');
    };
    worker.postMessage(files);
  };

  const openSaved = async (id: string) => {
    const files = await loadSaved(id);
    if (files) load(files, false, undefined, 'saved');
    else {
      setError('That saved file could not be opened. Please choose it again.');
      refreshSaved();
    }
  };

  const openSample = async () => {
    setError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}sample-data.zip`);
      if (!res.ok) throw new Error();
      load([new File([await res.blob()], 'sample-data.zip')], false, SAMPLE_FIRST_DAY, 'sample');
    } catch {
      setError("The sample data couldn't be loaded. Please try again.");
    }
  };

  const forget = async (id: string) => {
    await deleteSaved(id);
    refreshSaved();
  };

  return data ? (
    <Dashboard data={data} onReset={() => setData(null)} />
  ) : (
    <Upload onFiles={load} loading={loading} error={error} saved={saved} onOpenSaved={openSaved} onForget={forget} onSample={openSample} />
  );
}
