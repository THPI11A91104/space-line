import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as THREE from '../SPACE_LINE/node_modules/three/build/three.module.js';
const source = readFileSync(new URL('../SPACE_LINE/solar/solar.js', import.meta.url), 'utf8');
const reset = source.slice(source.indexOf('function resetCamera('), source.indexOf('\nfunction togglePause('));
const orbit = source.slice(source.indexOf('function createOrbit('), source.indexOf('\nasync function createEarth('));
for (const aspect of [393/700, 1440/900]) {
  test(`overview clears following and frames the system at aspect ${aspect}`, () => {
    const camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 1000);
    const state = {followed: 'moon', flight: {elapsed: .5}};
    const controls = {enableDamping:true,target:new THREE.Vector3(),update(){}};
    const ctx = {THREE,camera,state,controls,scene:{fog:{}},CONFIG:{camera:{position:new THREE.Vector3(58,50,78)},controls:{minDistance:5,maxDistance:150}},stopFollowing(){state.followed=null;state.flight=null;},updatePlanetInfo(){},updateActivePlanetButton(){}};
    vm.createContext(ctx);
    vm.runInContext(`let targetSnap={}, activeTarget={}, targetKey=''; ${reset}; resetCamera(true);`,ctx);
    assert.equal(state.followed,null);
    assert.equal(state.flight,null);
    assert.ok(camera.position.y / camera.position.length() > .999);
    assert.deepEqual(controls.target.toArray(),[0,0,0]);
    camera.updateMatrixWorld();
    for(const x of [-55,55]) {
      const projected = new THREE.Vector3(x,0,0).project(camera);
      assert.ok(Math.abs(projected.x)<1);
    }
    assert.equal(controls.enableDamping,true);
  });
}
test('orbit guides remain clear at overview scale', () => {
  const scene = new THREE.Scene();
  const ctx={THREE,scene,CONFIG:{orbit:{segments:512,color:0x78cfff,opacity:.65}},pointOnOrbit:(o,a)=>new THREE.Vector3(Math.cos(a)*50,0,Math.sin(a)*50)};
  vm.createContext(ctx);
  vm.runInContext(`${orbit}; createOrbit({});`,ctx);
  const line=scene.children[0];
  assert.equal(line.userData.orbitGuide,true);
  assert.equal(line.material.isLineBasicMaterial,true);
  assert.ok(line.material.opacity>=.6);
});
