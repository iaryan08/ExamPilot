'use client';

import { LogOut } from 'lucide-react';
import { useRef } from 'react';
import { signOut } from '@/app/login/actions';
import { SubmitButton } from './submit-button';

export function SignOut() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="btn quiet" onClick={() => dialog.current?.showModal()}>
        <LogOut size={15} /> Sign out
      </button>
      <dialog ref={dialog} className="confirm" aria-labelledby="sign-out-title">
        <h2 id="sign-out-title">Sign out?</h2>
        <p>Your chats and scores stay saved.</p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>Stay</button>
          <form action={signOut}><SubmitButton pending="Signing out…">Sign out</SubmitButton></form>
        </div>
      </dialog>
    </>
  );
}
