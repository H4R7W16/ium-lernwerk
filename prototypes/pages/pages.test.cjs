'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {preparePages}=require('./build.cjs'),preserved=require('../shared/revision-contract.cjs').expected(require('./bestand-sha256.json'),require('./revision-20261103.json'),require('./revision-20261105.json'),require('./revision-20261105-lernaufgaben.json'),require('./revision-20261106-papierbruecke.json'),require('./revision-20261106-papierbruecke-v2.json'),require('./revision-20261107-lernbogen-pilot.json'),require('./revision-20261107-gesamtrevision.json'),require('./revision-20261109-rq02.json'),require('./revision-20261109-rq02-fuehrung.json'));
const all=preparePages(),Y=require('../shared/class6-year.cjs');
test('historischer Bestand oder explizit gebundene Gesamtfassung; ungeplante Änderungen werden abgewiesen',()=>{
 assert.equal(Object.keys(require('./bestand-sha256.json').files).length,812);
 for(const [name,hash]of Object.entries(preserved.files))assert.equal(crypto.createHash('sha256').update(all.get(name)).digest('hex'),hash,name);
 for(const name of all.keys())if(!Object.hasOwn(preserved.files,name))assert.ok(name.startsWith('klasse6/')||name.startsWith('klasse7/'),name);
});
test('vollständiger Klasse6-Jahrgang mit Materialien, Werkzeugen und allen Jahreszugängen wird veröffentlicht',()=>{
 for(const m of Y.modules)for(const file of ['index.html','wissen.html','material.html','lehrkraft.html','briefing.html'])assert.ok(all.has('klasse6/'+m.area+'/'+file),m.id+'/'+file);
 for(const file of ['index.html','arbeit.html','stoffverteilung.html','jahresplan.html','wiederholen.html','jahresstart.html','uebergaenge.html','netze/netz-app.js','algorithmen/zeichnen-app.js','manifest.webmanifest','mantel-runtime.js'])assert.ok(all.has('klasse6/'+file),file);
 for(const r of Y.recalls)assert.ok(all.get('klasse6/'+r.area+'/schritt-'+r.step+'.html').includes('id="recall-'+r.step+'-'+r.block+'"'),r.id);
});
test('Klasse6-Speicher, Manifest und Offlinepaket bleiben im eigenen Unterpfad',()=>{
 const manifest=JSON.parse(all.get('klasse6/manifest.webmanifest'));
 assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
 assert.match(all.get('klasse6/mantel-runtime.js'),/KEY='ium-klasse'\+\(/);
 const worker=all.get('klasse6/mantel-sw.js');
 for(const [name]of all)if(name.startsWith('klasse6/')&&!name.endsWith('mantel-sw.js'))assert.ok(worker.includes(JSON.stringify(name.slice('klasse6/'.length))),name);
 assert.notEqual(worker,all.get('klasse5/mantel-sw.js'));
 assert.doesNotMatch(worker,/beispiele\/recherche/);
});

const {addComparison} = require('../vergleich/build.cjs');
test('Drei V3-Lernwege verweisen paarweise auf ihre Originale und lassen den Bestand unverändert', () => {
  // Navigationsschicht und Mondfrage kommen im Build nach preparePages().
  const before = new Map(all);
  before.set('klasse7/index.html', 'Jahrgang 7');
  before.set('beispiele/mondfrage/index.html', 'Vorhandene Mondfrage 3');
  const pages = addComparison(before);
  assert.equal(pages.size, before.size + 11);
  for (const [file, value] of before) assert.equal(pages.get(file), value, file);
  const html = pages.get('vergleich/index.html');
  const cards = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)];
  const pairs = cards.map(([, card]) => [...card.matchAll(/<a class="(neu|original)" href="([^"]+)" target="_blank" rel="noopener"/g)]
    .map(([, kind, href]) => [kind, href]));
  assert.deepEqual(pairs, [
    [['neu', '../beispiele/datei/'], ['original', '../klasse5/speicher-zugang/']],
    [['neu', '../beispiele/mondfrage/'], ['original', '../klasse5/recherche/']],
    [['neu', '../beispiele/werbung/'], ['original', '../klasse6/werbung/']],
  ]);
  assert.match(pages.get('beispiele/datei/index.html'), /<title>Wo ist meine Datei\?/);
  assert.match(pages.get('beispiele/werbung/index.html'), /<title>Woher wissen die das\?/);
});

test('Vergleich überschreibt keine vorhandene Adresse und benötigt alle Vergleichsziele', () => {
  for (const file of ['beispiele/datei/index.html', 'beispiele/werbung/index.html', 'vergleich/index.html', 'vergleich/medien/mia.jpg']) {
    const before = new Map([[file, 'Bestand']]);
    assert.throws(() => addComparison(before), /Bestehender Pages-Pfad/);
    assert.deepEqual([...before], [[file, 'Bestand']]);
  }
  const missing = new Map(all);
  missing.set('klasse7/index.html', 'Jahrgang 7');
  missing.set('beispiele/mondfrage/index.html', 'Vorhandene Mondfrage 3');
  missing.delete('klasse5/recherche/index.html');
  assert.throws(() => addComparison(missing), /Fehlendes Ziel.*klasse5\/recherche/);
});

test('Rückmeldung verknüpft drei konkrete Aufgabenpaare und bleibt ohne Eingabe zugänglich', () => {
  const before = new Map(all);
  before.set('klasse7/index.html', 'Jahrgang 7');
  before.set('beispiele/mondfrage/index.html', 'Vorhandene Mondfrage 3');
  const html = addComparison(before).get('vergleich/index.html');
  assert.match(html, /href="#fragen"/);
  const guide = html.match(/<section\b[^>]*id="fragen"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(guide);
  assert.equal(guide.match(/<li>/g)?.length, 4);
  assert.match(guide, /id="antworttext"/);
  assert.doesNotMatch(guide, /<(?:form|input|textarea)\b/);
  const destinations = [...guide.matchAll(/<div class="stellen">([\s\S]*?)<\/div>/g)].map(([, group]) =>
    [...group.matchAll(/<a href="([^"]+)" target="_blank" rel="noopener"/g)].map(([, href]) => href));
  assert.deepEqual(destinations, [
    ['../beispiele/datei/#schluss', '../klasse5/speicher-zugang/schritt-vergleichen.html#arbeitsstelle-die-drei-wege-auf-einen-blick'],
    ['../beispiele/mondfrage/#licht', '../klasse5/recherche/schritt-pruefen.html#lea-prueft'],
    ['../beispiele/werbung/#modell', '../klasse6/werbung/schritt-modell.html#arbeitsstelle-dein-eingriff'],
  ]);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="' + id + '"'), id);
});
