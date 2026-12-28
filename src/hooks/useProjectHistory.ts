import { useCallback, useRef, useState } from 'react';
import type { Project } from '../types';

export type ProjectUpdate = Project | ((current: Project) => Project);

interface HistoryTransaction {
  before: Project;
  depth: number;
}

const HISTORY_LIMIT = 80;

function sameProject(a: Project, b: Project): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * Project-scoped undo/redo with explicit transactions for pointer gestures.
 *
 * The rest of the application can keep using the familiar `setProject` API.
 * A drag may emit many updates, but those updates become one history entry
 * when the gesture ends.  Ordinary inspector edits remain one entry each.
 */
export function useProjectHistory(initial: Project) {
  const [project, setProjectState] = useState<Project>(initial);
  const currentRef = useRef<Project>(project);
  currentRef.current = project;
  const pastRef = useRef<Project[]>([]);
  const futureRef = useRef<Project[]>([]);
  const transactionRef = useRef<HistoryTransaction | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncHistory = useCallback(() => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
  }, []);

  const pushPast = useCallback((value: Project) => {
    pastRef.current = [...pastRef.current, value].slice(-HISTORY_LIMIT);
    futureRef.current = [];
  }, []);

  const setProject = useCallback(
    (update: ProjectUpdate) => {
      const current = currentRef.current;
      const next = typeof update === 'function' ? update(current) : update;
      if (next === current) return;
      currentRef.current = next;
      if (!transactionRef.current) pushPast(current);
      setProjectState(next);
      syncHistory();
    },
    [pushPast, syncHistory],
  );

  const beginTransaction = useCallback(() => {
    if (!transactionRef.current) {
      transactionRef.current = { before: currentRef.current, depth: 0 };
    }
    transactionRef.current.depth += 1;
  }, []);

  const finishTransaction = useCallback(() => {
    const transaction = transactionRef.current;
    if (!transaction) return;
    transaction.depth -= 1;
    if (transaction.depth > 0) return;
    transactionRef.current = null;
    if (!sameProject(transaction.before, currentRef.current)) {
      pushPast(transaction.before);
      syncHistory();
    }
  }, [pushPast, syncHistory]);

  const endTransaction = useCallback(() => {
    finishTransaction();
  }, [finishTransaction]);

  const undo = useCallback(() => {
    // A keyboard shortcut can arrive between the last pointer move and the
    // pointer-up event.  Close the gesture before walking the history.
    finishTransaction();
    const previous = pastRef.current.pop();
    if (!previous) {
      syncHistory();
      return;
    }
    futureRef.current.push(currentRef.current);
    currentRef.current = previous;
    setProjectState(previous);
    syncHistory();
  }, [finishTransaction, syncHistory]);

  const redo = useCallback(() => {
    finishTransaction();
    const next = futureRef.current.pop();
    if (!next) {
      syncHistory();
      return;
    }
    pastRef.current.push(currentRef.current);
    currentRef.current = next;
    setProjectState(next);
    syncHistory();
  }, [finishTransaction, syncHistory]);

  return {
    project,
    setProject,
    beginTransaction,
    endTransaction,
    undo,
    redo,
    canUndo,
    canRedo,
  };
}
