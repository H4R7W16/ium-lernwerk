'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Erst hinter der bisherigen Ausgabe ergänzen. Damit bleiben auch Navigation,
// Offlinepakete, Service Worker und das ältere Beispielverzeichnis unverändert.
const units = [
  ['beispiele/datei/index.html', 'Wo-ist-meine-Datei-V3.html',
    '4d7c099bac59d2e32f237d28ebe4c16686c3bc26729e84988cbd2b154127e707'],
  ['beispiele/werbung/index.html', 'Woher-wissen-die-das-V3.html',
    '1d09931cef66dd0ee095ba00f888ca7817d01c1f6c7a2aa6b3e22bd28762e6fe'],
];
const assets = [
  'index.html', 'vergleich.css',
  'medien/mia.jpg', 'medien/lea.webp', 'medien/mira.jpg',
  'medien/dm-sans.woff2', 'medien/fraunces.woff2',
  'medien/dm-sans-lizenz.txt', 'medien/fraunces-lizenz.txt',
];

function addComparison(pages) {
  const result = new Map(pages);
  function add(target, data) {
    if (result.has(target)) throw Error('Bestehender Pages-Pfad: ' + target);
    result.set(target, data);
  }

  for (const [target, source, hash] of units) {
    const html = fs.readFileSync(path.join(__dirname, source), 'utf8');
    if (crypto.createHash('sha256').update(html).digest('hex') !== hash) {
      throw Error('Sichtungsfassung verändert: ' + source);
    }
    add(target, html);
  }
  for (const file of assets) {
    const encoding = /\.(html|css|txt)$/.test(file) ? 'utf8' : null;
    add('vergleich/' + file, fs.readFileSync(path.join(__dirname, file), encoding));
  }

  // Alle internen Links und Medien unterhalb der GitHub-Pages-Projektadresse prüfen.
  const refs = [
    ...result.get('vergleich/index.html').matchAll(/(?:href|src)="([^"]+)"/g),
    ...result.get('vergleich/vergleich.css').matchAll(/url\("([^"]+)"\)/g),
  ];
  for (const [, ref] of refs) {
    if (ref.startsWith('https://')) continue;
    const url = new URL(ref, 'https://example.test/ium-lernwerk/vergleich/');
    const file = url.pathname.slice('/ium-lernwerk/'.length);
    if (url.origin !== 'https://example.test' || !url.pathname.startsWith('/ium-lernwerk/') ||
        !result.has(file.endsWith('/') ? file + 'index.html' : file)) {
      throw Error('Fehlendes Ziel auf der Vergleichsseite: ' + ref);
    }
  }
  return result;
}

module.exports = { addComparison };
