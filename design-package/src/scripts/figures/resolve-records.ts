import { playable, q, qa, setText } from './stage';
import { scenarios, records, levels, resolve, orgLayout } from '../../content/figures/resolve-records';

const recordY = (index: number) => 56 + index * 60;
const wire = (recordIndex: number, box: { y: number; height: number }) => `M312 ${recordY(recordIndex) + 27} C326 ${recordY(recordIndex) + 27} 326 ${box.y + box.height / 2} 340 ${box.y + box.height / 2}`;
const status = (flags: (string | undefined)[]) => flags.includes('over') ? 'Over-merged' : flags.includes('split') ? 'Split' : 'Resolved';
const show = (el: Element, visible: boolean) => (visible ? el.removeAttribute('display') : el.setAttribute('display', 'none'));

type Result = ReturnType<typeof resolve>;
// The scenario shown last, and the grouping set aside when the visitor switched.
const last = new WeakMap<HTMLElement, { choice: string; result: Result }>();
const setAside = new WeakMap<HTMLElement, Result>();

playable('resolve-records', async (root, run) => {
  const scenario = scenarios.find((entry) => entry.id === run.choice) ?? scenarios[0];
  const result = resolve(scenario.level, scenario.deleted);
  const layout = orgLayout(result.orgs);
  const verdict = status(result.orgs.map((org) => org.flag));

  // A changed choice keeps the previous grouping as a faint dashed outline.
  const before = last.get(root);
  if (before && before.choice !== run.choice) setAside.set(root, before.result);
  last.set(root, { choice: run.choice, result });
  const ghostResult = setAside.get(root);

  setText(q(root, '[data-out="count"]'), `${result.remaining} records → ${result.orgs.length} organizations`);
  setText(q(root, '[data-out="rule"]'), `Rule: ${levels.find((entry) => entry.id === scenario.level)!.rule}.`);

  const recordGroups = records.map((record) => q<SVGGElement>(root, `[data-record="${record.id}"]`));
  const wires = records.map((record) => q<SVGPathElement>(root, `[data-wire="${record.id}"]`));
  const slots = qa<SVGGElement>(root, '.rr-org');
  const statusGroup = q<SVGGElement>(root, '.rr-status');
  const ghost = q<SVGGElement>(root, '.rr-ghost');

  // The set aside grouping is drawn around the records it grouped, so it reads
  // against the records, whatever the new rule does to the organization boxes.
  const settleGhost = () => {
    const outlines = qa<SVGRectElement>(ghost, 'rect');
    const groups = ghostResult ? ghostResult.orgs.filter((org) => org.members.length > 0) : [];
    outlines.forEach((outline, index) => {
      const group = groups[index];
      show(outline, Boolean(group));
      if (!group) return;
      const first = Math.min(...group.members) - 1;
      const lastIndex = Math.max(...group.members) - 1;
      outline.setAttribute('y', String(recordY(first) - 3));
      outline.setAttribute('height', String((lastIndex - first) * 60 + 52 + 6));
    });
    show(q(ghost, 'text'), Boolean(ghostResult));
  };
  const settleRecord = (index: number) => {
    const record = records[index]!;
    const cluster = result.clusterOf.get(record.id);
    recordGroups[index]!.dataset.deleted = String(cluster === undefined);
    recordGroups[index]!.dataset.odd = String(result.odd.has(record.id));
    recordGroups[index]!.dataset.flag = cluster === undefined ? 'none' : result.orgs[cluster]?.flag ?? 'none';
    wires[index]!.setAttribute('d', cluster === undefined ? `M312 ${recordY(index) + 27}h0` : wire(index, layout[cluster]!));
    wires[index]!.dataset.hidden = String(cluster === undefined);
  };
  const fillSlot = (slot: number) => {
    const group = slots[slot]!;
    const org = result.orgs[slot];
    const box = layout[slot];
    group.dataset.present = String(Boolean(org));
    group.dataset.flag = org?.flag ?? 'none';
    if (box) {
      q(group, 'rect').setAttribute('y', String(box.y));
      q(group, 'rect').setAttribute('height', String(box.height));
      (['name', 'members', 'attr0', 'attr1'] as const).forEach((key, row) => q(group, `[data-org="${key}"]`).setAttribute('y', String(box.y + [28, 54, 78, 102][row]!)));
    }
    setText(q(group, '[data-org="name"]'), org?.name ?? '');
    setText(q(group, '[data-org="members"]'), org ? `records ${org.members.join(', ')}` : '');
    setText(q(group, '[data-org="attr0"]'), box?.lines[0] ?? '');
    setText(q(group, '[data-org="attr1"]'), box?.lines[1] ?? '');
  };
  const settleStatus = () => {
    statusGroup.dataset.status = verdict;
    setText(q(statusGroup, '[data-out="status"]'), verdict);
  };

  if (!run.animate) {
    records.forEach((_, index) => settleRecord(index));
    slots.forEach((slot, index) => {
      fillSlot(index);
      void run.tween(slot, { opacity: result.orgs[index] ? 1 : 0, transform: 'translateX(0px)' });
    });
    settleGhost();
    settleStatus();
    void run.tween(ghost, { opacity: 1 });
    return;
  }

  // Strike any deleted record, clear the board, then let each organization
  // gather its records in turn. The set aside grouping stays drawn beneath.
  records.forEach((record, index) => {
    const deleted = !result.clusterOf.has(record.id);
    recordGroups[index]!.dataset.deleted = String(deleted);
    recordGroups[index]!.dataset.odd = 'false';
    recordGroups[index]!.dataset.flag = 'none';
    wires[index]!.dataset.hidden = 'true';
  });
  settleGhost();
  void run.tween(ghost, { opacity: [0, 1] }, { duration: 0.3 });
  void run.tween(slots, { opacity: 0, transform: 'translateX(10px)' }, { duration: 0.16 });
  await run.wait(220);
  for (const [slot, org] of result.orgs.entries()) {
    if (!run.alive()) return;
    fillSlot(slot);
    org.members.forEach((id) => settleRecord(records.findIndex((record) => record.id === id)));
    await run.tween(slots[slot]!, { opacity: [0, 1], transform: ['translateX(10px)', 'translateX(0px)'] }, { duration: 0.3 });
    await run.wait(120);
  }
  if (!run.alive()) return;
  slots.forEach((_, index) => { if (!result.orgs[index]) fillSlot(index); });
  records.forEach((_, index) => settleRecord(index));
  settleStatus();
});
