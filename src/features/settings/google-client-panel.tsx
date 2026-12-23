"use client";
import { KeysForm, SettingsPanel, SettingsRow, useCloseRow } from "@/components/shared";
import { Link, Text, toast } from "@/components/ui";
import { saveClient } from "./actions";
import { clientRow, keychain } from "./labels";
import { useSave } from "./use-save";

export function GoogleClientPanel({ added }: { added: boolean }) {
  const close = useCloseRow();
  const { saving, error, save } = useSave(saveClient, () => {
    close();
    toast.success("Google sign-in is ready", "Now sign in from a product's own settings");
  });
  return (
    <SettingsPanel icon="google" title="Google sign-in" description="Added once. Each product then signs in with its own Google account">
      <SettingsRow icon="key" name={clientRow} value={added ? keychain : "Not added"}>
        <Text variant="small" tone="secondary">In <Link href="https://console.cloud.google.com/auth/clients" external>Google Cloud</Link>, turn on the Search Console API and create a client of the type Desktop app. You do this once for every product.</Text>
        <KeysForm fields={[{ name: "client", label: "Client ID", hint: "Ends in .apps.googleusercontent.com" }, { name: "secret", label: "Client secret", secret: true }]} action={added ? undefined : "Save"} stored={added} saving={saving} error={error} onSave={save} />
      </SettingsRow>
    </SettingsPanel>
  );
}
