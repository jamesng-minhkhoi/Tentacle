"use client";
import { useState, useTransition } from "react";
import { CenteredPage, FormStack } from "@/components/shared";
import { Button, Field, Heading, Input, Panel, Stack } from "@/components/ui";
import { signIn } from "./actions";

/** Owner password prompt shown when opening Tentacle from outside the Mac. */
export function SignIn() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () => {
    setError(null);
    start(async () => {
      const result = await signIn(password).catch(() => ({
        ok: false as const,
        error: "Couldn't reach Tentacle. Try again.",
      }));
      if (result.ok) {
        window.location.replace("/");
        return;
      }
      setError(result.error);
    });
  };

  return (
    <CenteredPage>
      <Panel>
        <Stack gap={6}>
          <Heading level={1} size="title">Tentacle</Heading>
          <FormStack
            onSubmit={submit}
            actions={<Button type="submit" variant="primary" loading={pending}>Sign in</Button>}
          >
            <Field label="Password" error={error ?? undefined}>
              <Input
                type="password"
                autoComplete="current-password"
                autoFocus
                disabled={pending}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          </FormStack>
        </Stack>
      </Panel>
    </CenteredPage>
  );
}
