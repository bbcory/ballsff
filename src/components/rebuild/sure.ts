/** New look: asks before a trade or an automatic cut goes through. The old look goes on as it did. */
import { askConfirm } from "@/components/confirm-host";
import { arcadeOn } from "@/lib/rebuild/arcade";

export const sure = (title: () => string, confirmLabel: string, description?: string): Promise<boolean> =>
  arcadeOn() ? askConfirm({ title: title(), confirmLabel, cancelLabel: "Not yet", ...(description ? { description } : {}) }) : Promise.resolve(true);
