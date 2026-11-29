import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Collision } from '../src/engine/collision';
import { Pedestrian } from '../src/engine/pedestrian';
import { MIRADOR, baseFloor } from '../src/world/stations/mirador';

const ground = (x: number, z: number) => baseFloor(x, z, 1.5);
function trip(fps: number) {
  const walker = new Pedestrian();
  const collision = new Collision();
  collision.bounds = MIRADOR.bounds;
  collision.boxes = MIRADOR.blockers.map(([minx,maxx,minz,maxz]) => ({minx,maxx,minz,maxz}));
  const p = new Vector3(-60.25, 1.5, -13);
  const heights: number[] = [];
  for (let i = 0; i < fps * 3; i++) {
    walker.update(1/fps, p, {x:0,y:1}, 0, true, false, collision, ground);
    assert.ok(ground(p.x,p.z) !== null && walker.grounded);
    assert.equal(p.y,ground(p.x,p.z));
    heights.push(p.y);
  }
  assert.ok(Math.max(...heights) > 2.09 && heights.at(-1)! < 2.08);
  const end = p.clone();
  for (let i=0; i<fps*2; i++) walker.update(1/fps,p,{x:1,y:0},0,true,false,collision,ground);
  assert.ok(p.x >= -61.51 && p.x <= -59, 'el radio del cuerpo queda dentro del puente');
  return end;
}
const reference=trip(60);
for (const fps of [15,24,30,90,120,144]) assert.ok(reference.distanceTo(trip(fps)) < 1e-7);
const c = new Collision();
c.boxes=[{minx:-85.7,maxx:-82.3,minz:-23.4,maxz:-21.2}];
const p=new Vector3(-84,3,-16), walker=new Pedestrian();
for(let i=0;i<180;i++) walker.update(1/60,p,{x:0,y:1},Math.PI,true,false,c,ground);
assert.ok(p.z>=-20.71 && walker.speed<0.01 && walker.grounded);
assert.equal(p.y,1.5);
assert.equal(ground(-77,1),null);
console.log('OK: 15–144 Hz, pendiente en ambos sentidos de altura, borde, obstáculo, gravedad y apoyo.');
