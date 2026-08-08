"use client";

import { useState, useTransition } from "react";

type EstadoBase = { error?: string; ok?: boolean };

// Alternativa a useActionState para diálogos: evita depender de un
// useEffect para reaccionar al resultado (cerrar el diálogo, mostrar un
// toast). El callback onSuccess corre inmediatamente después de resolver la
// Server Action, dentro del mismo gesto del usuario.
export function useServerAction<TState extends EstadoBase>(
  action: (prev: TState, formData: FormData) => Promise<TState>,
  initialState: TState,
  onSuccess?: (state: TState) => void
) {
  const [state, setState] = useState<TState>(initialState);
  const [isPending, startTransition] = useTransition();

  function submit(formData: FormData) {
    startTransition(async () => {
      const result = await action(state, formData);
      setState(result);
      if (result.ok) {
        onSuccess?.(result);
      }
    });
  }

  return [state, submit, isPending] as const;
}
