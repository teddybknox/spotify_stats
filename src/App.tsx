import { useCallback, useEffect, useState } from 'react';
import Upload from './components/Upload';
import Dashboard from './components/Dashboard';
import type { ParseResult } from './lib/types';
import { track } from './lib/analytics';
import { deleteSaved, listSaved, loadSaved, saveUpload, uploadId, type SavedMeta } from './lib/saved';
import { goTo, readLastOpened, useRoute, writeLastOpened, type LastOpened } from './lib/route';

/** The sample covers Jan 1, 2021 onwards, even if the first play lands on Jan 2 in some time zones. */
const SAMPLE_FIRST_DAY = '2021-01-01';

export default function App() {
  const [data, setData] = useState<ParseResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedMeta[]>([]);
  const route = useRoute();

  const refreshSaved = useCallback(() => {
    listSaved().then(setSaved);
  }, []);
  useEffect(refreshSaved, [refreshSaved]);

  const load = (files: File[], save = true, firstDay?: string, source = 'upload', opened?: LastOpened) => {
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
        writeLastOpened(opened ?? { kind: 'saved', id: uploadId(files) });
        goTo('app');
        if (save) {
          const plays = result.plays;
          saveUpload(files, { plays: plays.length, from: plays[0].day, to: plays[plays.length - 1].day }).then(
            refreshSaved,
          );
        }
      } else {
        track('Load failed', { source, reason: 'unreadable' });
        setError(e.data.error);
        goTo('landing', true);
      }
    };
    worker.onerror = (e) => {
      setLoading(false);
      worker.terminate();
      track('Load failed', { source, reason: 'error' });
      setError(e.message || 'Something went wrong reading that file.');
      goTo('landing', true);
    };
    worker.postMessage(files);
  };

  const openSaved = async (id: string) => {
    const files = await loadSaved(id);
    if (files) load(files, false, undefined, 'saved', { kind: 'saved', id });
    else {
      setError('That saved file could not be opened. Please choose it again.');
      refreshSaved();
      goTo('landing', true);
    }
  };

  const openSample = async () => {
    setError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}sample-data.zip`);
      if (!res.ok) throw new Error();
      load([new File([await res.blob()], 'sample-data.zip')], false, SAMPLE_FIRST_DAY, 'sample', { kind: 'sample' });
    } catch {
      setError("The sample data couldn't be loaded. Please try again.");
      goTo('landing', true);
    }
  };

  const forget = async (id: string) => {
    await deleteSaved(id);
    refreshSaved();
  };

  // Opening /app directly (a refresh, a bookmark, or Forward) reopens whatever was open last in this browser.
  // With nothing to reopen, it goes back to the landing page.
  const reopening = route === 'app' && !data;
  useEffect(() => {
    if (!reopening || loading) return;
    const last = readLastOpened();
    if (last?.kind === 'sample') openSample();
    else if (last?.kind === 'saved') openSaved(last.id);
    else goTo('landing', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reopening]);

  if (route === 'app' && data) return <Dashboard data={data} onReset={() => goTo('landing')} />;
  if (reopening)
    return (
      <main className="upload-page reopen">
        <div className="spinner" aria-hidden />
        <p className="muted">Opening your listening history…</p>
      </main>
    );
  return (
    <Upload onFiles={load} loading={loading} error={error} saved={saved} onOpenSaved={openSaved} onForget={forget} onSample={openSample} />
  );
}
