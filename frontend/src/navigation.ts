import { useLayoutEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Post, Setter, Thread, View } from './skins/contract';

export function useDraft(key?: string) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const set: Setter<string> = (value) => {
    if (!key) return;
    setDrafts((current) => {
      const next = typeof value === 'function' ? value(current[key] ?? '') : value;
      const copy = { ...current };
      if (next) copy[key] = next;
      else delete copy[key];
      return copy;
    });
  };
  return [key ? (drafts[key] ?? '') : '', set, () => setDrafts({})] as const;
}

type Source = { view: View; top: number; focus: string };
function linkedThread() {
  return location.hash.match(/^#\/threads\/([\w-]+)$/)?.[1];
}

// Keep the source in memory. Browser history only needs the public thread ID.
export function useThreadNavigation(
  view: View,
  setView: Setter<View>,
  setPosts: Setter<Post[]>,
  setError: Setter<string>,
  ready: boolean,
  boardLoading: boolean,
  clear: () => void
) {
  const source = useRef<Source | null>(null);
  const restoring = useRef(false);
  const initial = useRef(true);
  const pending = useRef(0);
  const [opening, setOpening] = useState('');
  const key =
    view.name === 'thread'
      ? 'thread/' + view.thread.id
      : view.name === 'board'
        ? 'board/' + view.board.slug
        : view.name;

  function cancel() {
    pending.current++;
    setOpening('');
  }
  async function enter(id: string, fromHistory = false) {
    const seq = ++pending.current;
    const origin = { view, top: window.scrollY, focus: document.activeElement?.id || '' };
    setOpening(id);
    try {
      const data = await api.get<{ item: Thread; posts: Post[] }>('/threads/' + encodeURIComponent(id));
      if (seq !== pending.current) return;
      clear();
      setPosts(data.posts);
      setView({ name: 'thread', thread: data.item });
      void api.post('/threads/' + encodeURIComponent(id) + '/view').catch(() => {});
      if (!fromHistory) {
        source.current = origin;
        history.pushState({ wallThread: id }, '', '#/threads/' + encodeURIComponent(id));
      }
    } catch (error) {
      if (seq === pending.current) {
        setError((error as Error).message);
        if (fromHistory) history.replaceState(null, '', location.pathname + location.search);
      }
    } finally {
      if (seq === pending.current) setOpening('');
    }
  }
  function restore() {
    clear();
    restoring.current = true;
    setView(source.current?.view ?? { name: 'home' });
  }
  function back() {
    if (source.current && history.state?.wallThread) history.back();
    else restore();
  }

  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => {
      history.scrollRestoration = previous;
    };
  }, []);
  useLayoutEffect(() => {
    cancel();
    if (view.name !== 'thread' && !initial.current && linkedThread()) {
      history.replaceState(null, '', location.pathname + location.search);
      source.current = null;
    }
    if (!restoring.current) window.scrollTo(0, 0);
    return () => {
      pending.current++;
    };
  }, [key]);
  useLayoutEffect(() => {
    if (ready && initial.current) {
      initial.current = false;
      const id = linkedThread();
      if (id) void enter(id, true);
    }
    if (restoring.current && !boardLoading) {
      restoring.current = false;
      window.scrollTo(0, source.current?.top ?? 0);
      document.getElementById(source.current?.focus ?? '')?.focus({ preventScroll: true });
    }
    function pop() {
      cancel();
      const id = linkedThread();
      if (id) void enter(id, true);
      else if (view.name === 'thread') restore();
    }
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  });
  return {
    enter,
    back,
    cancel,
    opening,
    reset: () => {
      cancel();
      source.current = null;
    }
  };
}
