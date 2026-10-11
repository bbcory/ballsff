import { useQuery } from "@tanstack/react-query";
import { useBlockedUsers } from "@/lib/moderation";
import { loadPeople } from "@/lib/friends";
import { Button } from "@/components/ui/button";
export function BlockedMembers() {
  const blocks = useBlockedUsers();
  const ids = [...blocks.blocked];
  const people = useQuery({
    queryKey: ["blocked-identities", ids],
    queryFn: async () => [...(await loadPeople(ids)).values()],
    enabled: ids.length > 0,
  });
  if (!ids.length) return null;
  return (
    <section className="mt-5 border-t border-border pt-4">
      <h2 className="mb-2 text-sm font-semibold">Blocked members</h2>
      {ids.map((id) => (
        <div
          key={id}
          className="flex min-h-14 items-center justify-between gap-2 border-b border-border"
        >
          <span className="truncate text-sm">
            {people.data?.find((p) => p.userId === id)?.name ?? "Member"}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={blocks.unblock.isPending}
            onClick={() => blocks.unblock.mutate(id)}
          >
            Unblock
          </Button>
        </div>
      ))}
    </section>
  );
}
