"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

type SaveState = "saved" | "saving" | "error";

type SaveStatusContextValue = {
  state: SaveState;
  run: (save: () => Promise<void>) => void;
  retry: () => void;
};

const SaveStatusContext = createContext<SaveStatusContextValue | null>(null);

export function SaveStatusProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SaveState>("saved");
  const lastSave = useRef<(() => Promise<void>) | null>(null);

  const run = useCallback((save: () => Promise<void>) => {
    lastSave.current = save;
    setState("saving");
    save().then(
      () => setState("saved"),
      () => setState("error"),
    );
  }, []);

  const retry = useCallback(() => {
    if (lastSave.current) {
      run(lastSave.current);
    }
  }, [run]);

  return (
    <SaveStatusContext.Provider value={{ state, run, retry }}>
      {children}
    </SaveStatusContext.Provider>
  );
}

export function useSaveStatus(): SaveStatusContextValue {
  const ctx = useContext(SaveStatusContext);
  if (!ctx) {
    throw new Error("useSaveStatus는 SaveStatusProvider 안에서 써야 합니다");
  }
  return ctx;
}
