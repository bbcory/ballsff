/** Drag-to-reorder draft queue, saved to the server on every drop. */
import { useEffect, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, X } from "lucide-react";

import type { DraftBoardPlayer } from "@/lib/draft-board.server";
import { PlayerHead, PosChip } from "./shared";

function Row({
  player,
  index,
  onRemove,
}: {
  player: DraftBoardPlayer;
  index: number;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: player.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-2 py-1.5 ${
        isDragging ? "z-10 ring-1 ring-primary/50" : ""
      }`}
    >
      <button
        type="button"
        className="touch-none px-0.5 text-muted-foreground"
        aria-label="Reorder"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="num w-4 text-center text-[11px] font-bold text-muted-foreground">{index + 1}</span>
      <PlayerHead
        name={player.name}
        headshot={player.headshot}
        position={player.position}
        nflTeam={player.nflTeam}
        size={28}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{player.name}</span>
      <PosChip position={player.position} />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${player.name} from queue`}
        className="rounded p-1 text-muted-foreground active:bg-surface-2"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}

export function QueueList({
  queue,
  byId,
  onChange,
}: {
  queue: string[];
  byId: Map<string, DraftBoardPlayer>;
  onChange: (ids: string[]) => void;
}) {
  const [order, setOrder] = useState<string[]>(queue);
  useEffect(() => setOrder(queue), [queue]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      order,
      order.indexOf(String(active.id)),
      order.indexOf(String(over.id)),
    );
    setOrder(next);
    onChange(next);
  };

  const rows = order.map((id) => byId.get(id)).filter(Boolean) as DraftBoardPlayer[];

  if (rows.length === 0) {
    return (
      <p className="px-2 py-8 text-center text-sm text-muted-foreground">
        Your queue is empty. Tap the bookmark on any player card to line up your next picks.
      </p>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order} strategy={verticalListSortingStrategy}>
        <ul className="space-y-1.5">
          {rows.map((p, i) => (
            <Row
              key={p.id}
              player={p}
              index={i}
              onRemove={() => {
                const next = order.filter((id) => id !== p.id);
                setOrder(next);
                onChange(next);
              }}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
