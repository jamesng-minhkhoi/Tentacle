import { EmptyState } from "@/components/shared";
import { Button, Container } from "@/components/ui";

export default function HomePage() {
  return (
    <Container width="md">
      <EmptyState title="tentacle" muted="nothing here yet" description="The components are ready. Screens come next."
        action={<Button variant="primary" href="/design-system" trailingIcon="arrow-right">See the components</Button>} />
    </Container>
  );
}
