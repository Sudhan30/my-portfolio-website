// A room's object: the pieces, cut with the even grain, and the agents that
// stand among them.
import { Group } from 'three';
import { agent } from '../crew/agents.ts';
import { headAt, type PaperObject } from '../objects/types.ts';
import { VIEW } from '../stage/formation.ts';
import { build } from './model.ts';

const DEG = 180 / Math.PI;

export function buildRoom(object: PaperObject) {
  const model = build(object, { even: true });
  // How far the object's own axes are turned from the reader's.
  const off = object.turn - VIEW.azimuth, c = Math.cos(off), s = Math.sin(off);
  const cast = (object.agents ?? []).map((part) => {
    // An agent works in the reader's right and forward, so its parent undoes the
    // object's turn; inside the object's group it still leans with everything else.
    const holder = new Group();
    holder.rotation.y = -off;
    model.group.add(holder);
    const made = agent(part.kind);
    holder.add(made.group);
    const u = part.x * c + part.z * s, w = part.z * c - part.x * s;
    const body = part.body + off * DEG;
    return {
      set(seconds: number) {
        const { head, chin, eyes } = headAt(part, seconds);
        made.set({ u, w, body, head: body + head, chin, eyes, lean: 0, eyeHeight: 1, sheet: 0, tilt: 0 });
      },
    };
  });
  const set = (seconds: number) => {
    model.set(seconds);
    // A held piece goes on layer 1, which the table's shadow does not see. Its
    // own light still shades whatever is behind it.
    object.pieces.forEach((piece, i) => {
      if (piece.held !== undefined) model.meshes[i]!.traverse((mesh) => mesh.layers.set(seconds < piece.held! ? 1 : 0));
    });
    for (const one of cast) one.set(seconds);
  };
  set(0);
  return { ...model, set, under: object.under };
}
