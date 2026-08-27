export type ScheduleTask = { id: string; start_date?: string | null; due_date?: string | null; status?: string | null };
export type ScheduleDependency = { task_id: string; predecessor_task_id: string; relation_type?: string | null; lag_days?: number | null };
export type CpmResult = { criticalIds: Set<string>; projectDuration: number; earliestStart: Map<string, number>; earliestFinish: Map<string, number>; latestStart: Map<string, number>; slack: Map<string, number>; hasCycle: boolean };

function durationDays(task: ScheduleTask) {
  if (!task.start_date || !task.due_date) return 1;
  const start = Date.parse(`${task.start_date}T00:00:00Z`);
  const end = Date.parse(`${task.due_date}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
}

export function calculateCriticalPath(tasks: ScheduleTask[], dependencies: ScheduleDependency[]): CpmResult {
  const active = tasks.filter((task) => task.status !== "not_applicable");
  const taskMap = new Map(active.map((task) => [task.id, task]));
  const incoming = new Map<string, ScheduleDependency[]>();
  const outgoing = new Map<string, ScheduleDependency[]>();
  const indegree = new Map<string, number>();
  for (const task of active) { incoming.set(task.id, []); outgoing.set(task.id, []); indegree.set(task.id, 0); }
  for (const dep of dependencies) {
    if (!taskMap.has(dep.task_id) || !taskMap.has(dep.predecessor_task_id) || dep.task_id === dep.predecessor_task_id) continue;
    incoming.get(dep.task_id)?.push(dep);
    outgoing.get(dep.predecessor_task_id)?.push(dep);
    indegree.set(dep.task_id, (indegree.get(dep.task_id) ?? 0) + 1);
  }
  const queue = [...active.filter((task) => (indegree.get(task.id) ?? 0) === 0).map((task) => task.id)];
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const dep of outgoing.get(id) ?? []) {
      const next = (indegree.get(dep.task_id) ?? 0) - 1;
      indegree.set(dep.task_id, next);
      if (next === 0) queue.push(dep.task_id);
    }
  }
  const hasCycle = order.length !== active.length;
  if (hasCycle) {
    for (const task of active) if (!order.includes(task.id)) order.push(task.id);
  }
  const es = new Map<string, number>();
  const ef = new Map<string, number>();
  for (const id of order) {
    const task = taskMap.get(id)!;
    let start = 0;
    for (const dep of incoming.get(id) ?? []) {
      const predStart = es.get(dep.predecessor_task_id) ?? 0;
      const predFinish = ef.get(dep.predecessor_task_id) ?? 0;
      const ownDuration = durationDays(task);
      const predDuration = durationDays(taskMap.get(dep.predecessor_task_id)!);
      const lag = Number(dep.lag_days ?? 0);
      switch (dep.relation_type ?? "FS") {
        case "SS": start = Math.max(start, predStart + lag); break;
        case "FF": start = Math.max(start, predFinish + lag - ownDuration); break;
        case "SF": start = Math.max(start, predStart + lag - ownDuration); break;
        default: start = Math.max(start, predStart + predDuration + lag); break;
      }
    }
    es.set(id, start);
    ef.set(id, start + durationDays(task));
  }
  const projectDuration = Math.max(0, ...ef.values());
  const lf = new Map<string, number>();
  const ls = new Map<string, number>();
  for (const id of [...order].reverse()) {
    const task = taskMap.get(id)!;
    const successors = outgoing.get(id) ?? [];
    let finish = projectDuration;
    if (successors.length) {
      const candidates = successors.map((dep) => {
        const successor = taskMap.get(dep.task_id)!;
        const successorStart = ls.get(dep.task_id) ?? projectDuration - durationDays(successor);
        const successorFinish = lf.get(dep.task_id) ?? projectDuration;
        const lag = Number(dep.lag_days ?? 0);
        switch (dep.relation_type ?? "FS") {
          case "SS": return successorStart - lag + durationDays(task);
          case "FF": return successorFinish - lag;
          case "SF": return successorFinish - lag + durationDays(task);
          default: return successorStart - lag;
        }
      });
      finish = Math.min(...candidates);
    }
    lf.set(id, finish);
    ls.set(id, finish - durationDays(task));
  }
  const slack = new Map<string, number>();
  const criticalIds = new Set<string>();
  for (const task of active) {
    const value = Math.max(0, (ls.get(task.id) ?? 0) - (es.get(task.id) ?? 0));
    slack.set(task.id, value);
    if (value <= 0.0001) criticalIds.add(task.id);
  }
  return { criticalIds, projectDuration, earliestStart: es, earliestFinish: ef, latestStart: ls, slack, hasCycle };
}
