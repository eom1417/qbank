import { Button } from '../../../design-system/components/xr/core/Button.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import type { useTyped } from '../use-typed.js';

interface EntryProps {
  typed: ReturnType<typeof useTyped>;
  label: string;
  hint?: string;
  action: string;
  /** A key or a password: typed hidden, never filled in by the browser. */
  secret?: boolean;
}

/** One value typed by the owner and sent with its button (a callback address, a code, a key). */
export function TypedEntry({ typed, label, hint, action, secret = false }: EntryProps) {
  return (
    <>
      <TextField
        label={label}
        hint={hint}
        type={secret ? 'password' : 'text'}
        autoComplete="off"
        value={typed.value}
        onChange={typed.setValue}
      />
      <div className="x-actions">
        <Button disabled={!typed.ready} onClick={typed.send}>
          {action}
        </Button>
      </div>
    </>
  );
}
