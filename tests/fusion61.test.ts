import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { rulerCmAtY, rulerYAtCm, recordsInOrder, coordinateMatches, nextUnlockedStation } from '../src/data/fusion61';
import { OFFICIAL_CM } from '../src/data/riverData';
const ok = (name: string) => console.log('ok - ' + name);
for (let cm = 150; cm <= 450; cm += 10) assert.equal(rulerCmAtY(rulerYAtCm(cm)), cm);
assert.equal(rulerCmAtY(-1000), 450); assert.equal(rulerCmAtY(1000), 150);
for (const cm of OFFICIAL_CM) assert.equal(rulerCmAtY(rulerYAtCm(cm)), cm);
ok('regla: 31 marcas, límites y valores de referencia');
assert.ok(recordsInOrder([0,1,2,3,4,5,6]));
for (const invalid of [[],[0,1,2],[0,1,2,3,4,5,5],[1,0,2,3,4,5,6]]) assert.ok(!recordsInOrder(invalid));
ok('tabla: exige siete registros en orden sin duplicados');
assert.ok(coordinateMatches(2, OFFICIAL_CM[2], 2, OFFICIAL_CM[2]));
assert.ok(!coordinateMatches(1, OFFICIAL_CM[2], 2, OFFICIAL_CM[2]));
assert.ok(!coordinateMatches(2, OFFICIAL_CM[2] - 10, 2, OFFICIAL_CM[2]));
ok('coordenadas: comprueba ambos ejes');
for (let k = 0; k < 5; k++) {
  assert.equal(nextUnlockedStation(k, k + 1, true), k + 1);
  assert.equal(nextUnlockedStation(k, k, true), null);
  assert.equal(nextUnlockedStation(k, k + 1, false), null);
}
assert.equal(nextUnlockedStation(5, 5, true), null);
assert.equal(nextUnlockedStation(6, 5, true), null);
assert.equal(nextUnlockedStation(-1, 5, true), null);
ok('acceso directo: no salta bloqueos ni altera evaluación');
const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
assert.equal(sha('src/assets/ribera.glb'), '03de39ef0536fc4c0d02b622f453b4c01c222880a0d81435066e2ae1ddf87ebc');
assert.equal(sha('art/Ribera.blend'), 'fb55ec82865556b79b66917084cf86276cacce91a17750d05ce56a2c210bd661');
assert.ok(readFileSync('art/Ribera.blend1').length > 0);
ok('Ribera: fuentes originales intactas');
function scan(dir: string): string[] { return readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? scan(`${dir}/${e.name}`) : [`${dir}/${e.name}`]); }
const prohibited = /\b(barco|barcos|lancha|lanchas|canoa|canoas|balsa|balsas|bote|botes|embarcadero|embarcaderos|sailing)\b/i;
const hits = scan('src').filter(f=>/\.(ts|tsx)$/.test(f)).flatMap(f=>readFileSync(f,'utf8').split('\n').filter(line=>!/^\s*(\/\/|\*|\/\*)/.test(line)&&prohibited.test(line.replace(/d !== 'lancha'/, ''))).map(line=>`${f}: ${line}`));
assert.deepEqual(hits, []);
ok('sin transporte acuático en el código fuente');
