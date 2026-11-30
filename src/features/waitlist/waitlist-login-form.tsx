'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAction } from '@/hooks/use-action';
import { waitlistLoginAction } from '@/features/waitlist/actions';

function WaitlistLoginForm() {
  const router = useRouter();
  const { run, pending, error } = useAction(waitlistLoginAction, {
    onSuccess: () => router.refresh(),
    toastError: false,
  });

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run({
      username: String(form.get('username') ?? ''),
      password: String(form.get('password') ?? ''),
    });
  };

  return (
    <div className="mx-auto w-full max-w-sm rounded-2xl border border-ink-200 bg-surface p-6 shadow-md sm:p-8">
      <span className="flex size-12 items-center justify-center rounded-xl bg-brand-gradient text-white">
        <Lock className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-extrabold text-ink-950">Wachtlijst beheer</h1>
      <p className="mt-1 text-sm text-ink-600">Log in met je wachtlijstaccount.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Field label="Gebruikersnaam" htmlFor="username">
          <Input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </Field>
        <Field label="Wachtwoord" htmlFor="password">
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        {error && <Alert tone="danger">{error}</Alert>}
        <Button type="submit" className="w-full" size="lg" loading={pending}>
          Inloggen
        </Button>
      </form>
    </div>
  );
}

export { WaitlistLoginForm };
