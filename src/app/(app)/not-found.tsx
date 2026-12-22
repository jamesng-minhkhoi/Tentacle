import { EmptyState, Page } from "@/components/shared";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <Page>
      <EmptyState title="Nothing here" muted="it may have been removed" action={<Button variant="primary" href="/" trailingIcon="arrow-right">Go to Home</Button>} />
    </Page>
  );
}
