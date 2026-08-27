import assert from 'node:assert/strict';
import { calculateCriticalPath } from '../lib/scheduling/cpm.ts';
const tasks=[
 {id:'A',start_date:'2026-01-01',due_date:'2026-01-03',status:'todo'},
 {id:'B',start_date:'2026-01-04',due_date:'2026-01-08',status:'todo'},
 {id:'C',start_date:'2026-01-04',due_date:'2026-01-04',status:'todo'},
 {id:'D',start_date:'2026-01-09',due_date:'2026-01-10',status:'todo'},
];
const deps=[{predecessor_task_id:'A',task_id:'B',relation_type:'FS',lag_days:0},{predecessor_task_id:'A',task_id:'C',relation_type:'FS',lag_days:0},{predecessor_task_id:'B',task_id:'D',relation_type:'FS',lag_days:0},{predecessor_task_id:'C',task_id:'D',relation_type:'FS',lag_days:0}];
const result=calculateCriticalPath(tasks,deps);
assert.equal(result.hasCycle,false);
assert.equal(result.criticalIds.has('A'),true);
assert.equal(result.criticalIds.has('B'),true);
assert.equal(result.criticalIds.has('D'),true);
assert.equal(result.criticalIds.has('C'),false);
console.log('scheduling.test.mjs: OK');
