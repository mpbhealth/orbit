export interface GanttNode {
  id: string;
  start?: string | null;
  due?: string | null;
}

export interface GanttEdge {
  sourceId: string;
  targetId: string;
}

function durationDays(node: GanttNode): number {
  if (node.start && node.due) {
    const start = new Date(`${node.start.slice(0, 10)}T00:00:00Z`).getTime();
    const due = new Date(`${node.due.slice(0, 10)}T00:00:00Z`).getTime();
    if (Number.isFinite(start) && Number.isFinite(due) && due >= start) {
      return Math.max(1, Math.round((due - start) / 86_400_000) + 1);
    }
  }
  return 1;
}

export function criticalPathIds(nodes: GanttNode[], edges: GanttEdge[]): Set<string> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const preds = new Map<string, string[]>();
  const succs = new Map<string, string[]>();
  for (const node of nodes) {
    preds.set(node.id, []);
    succs.set(node.id, []);
  }
  for (const edge of edges) {
    if (!byId.has(edge.sourceId) || !byId.has(edge.targetId)) continue;
    preds.get(edge.targetId)?.push(edge.sourceId);
    succs.get(edge.sourceId)?.push(edge.targetId);
  }

  const longest = new Map<string, number>();
  const incoming = new Map<string, number>();
  for (const node of nodes) incoming.set(node.id, preds.get(node.id)?.length ?? 0);

  const queue = nodes.filter((node) => (incoming.get(node.id) ?? 0) === 0).map((node) => node.id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift() as string;
    order.push(id);
    for (const next of succs.get(id) ?? []) {
      incoming.set(next, (incoming.get(next) ?? 1) - 1);
      if ((incoming.get(next) ?? 0) === 0) queue.push(next);
    }
  }

  for (const id of order) {
    const node = byId.get(id);
    if (!node) continue;
    const incomingLongest = (preds.get(id) ?? []).reduce(
      (max, pred) => Math.max(max, longest.get(pred) ?? 0),
      0
    );
    longest.set(id, incomingLongest + durationDays(node));
  }

  const maxLen = Math.max(0, ...longest.values());
  const critical = new Set<string>();
  for (const [id, length] of longest) {
    if (length === maxLen && maxLen > 0) critical.add(id);
  }

  for (let i = order.length - 1; i >= 0; i -= 1) {
    const id = order[i];
    if (!critical.has(id)) continue;
    const need = (longest.get(id) ?? 0) - durationDays(byId.get(id) as GanttNode);
    for (const pred of preds.get(id) ?? []) {
      if ((longest.get(pred) ?? 0) === need) critical.add(pred);
    }
  }

  return critical;
}

export function edgeKey(sourceId: string, targetId: string): string {
  return `${sourceId}->${targetId}`;
}
