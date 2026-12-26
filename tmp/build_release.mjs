import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(__filename), '..');
const src = path.join(root, 'tmp', 'encounter_sources');
const out = path.join(root, 'Актуальное', '14 — Калькулятор боёв');

const read = (p) => fs.readFileSync(p, 'utf8');
const csvRaw = read(path.join(out, 'monsters.csv')).replace(/^\uFEFF/, '');
const template = read(path.join(src, 'template.html'));

const core = [
  'app-core.js', 'planning-core.js', 'advanced-core.js', 'choice-core.js', 'cohesion-core.js'
].map(f => read(path.join(src, f))).join('\n');

const v34Core = read(path.join(src, 'v34-core.js'))
  .replace('__TRAPS_DATA__', () => read(path.join(src, 'traps-data.json')));

const v35Core = read(path.join(src, 'v35-core.js'))
  .replace('__CONDITIONS_DATA__', () => read(path.join(src, 'conditions-data.json')))
  .replace('__TREASURE_CATALOG__', () => read(path.join(src, 'treasure-catalog.json')));

const itemsJs = read(path.join(src, 'items.js'))
  .replace('__CURIO_PROPERTIES__', () => read(path.join(src, 'curio-properties.json')));

const cssBundle = [
  'extra.css', 'planning.css', 'advanced.css', 'ux.css', 'choices.css', 'workflow.css', 'v34.css', 'v37.css', 'v38.css', 'v39.css', 'v310.css'
].map(f => read(path.join(src, f))).join('\n');

let html = template;
const replaceOnce = (token, value) => {
  const idx = html.indexOf(token);
  assert.ok(idx >= 0, 'Missing token in template.html: ' + token);
  html = html.slice(0, idx) + value + html.slice(idx + token.length);
};

replaceOnce('__CSV_DATA__', JSON.stringify(csvRaw).replace(/</g, '\\u003c'));
replaceOnce('__CORE__', core);
replaceOnce('__V34_CORE__', v34Core);
replaceOnce('__V35_CORE__', v35Core);
replaceOnce('__V36_CORE__', read(path.join(src, 'v36-core.js')));
replaceOnce('__V37_CORE__', read(path.join(src, 'v37-core.js')));
replaceOnce('__V38_CORE__', read(path.join(src, 'v38-core.js')));
replaceOnce('__V39_CORE__', read(path.join(src, 'v39-core.js')));
replaceOnce('__V310_CORE__', read(path.join(src, 'v310-core.js')));
replaceOnce('__GUIDE_DATA__', read(path.join(src, 'guide-data.js')));
replaceOnce('__UI__', read(path.join(src, 'app-ui.js')));
replaceOnce('__EXTRA__', read(path.join(src, 'app-extra.js')));
replaceOnce('__PLANNING__', read(path.join(src, 'app-planning.js')));
replaceOnce('__ADVANCED__', read(path.join(src, 'app-advanced.js')));
replaceOnce('__UX__', read(path.join(src, 'app-ux.js')));
replaceOnce('__CHOICES__', read(path.join(src, 'app-choices.js')));
replaceOnce('__SCENE_MODE__', read(path.join(src, 'scene-mode.js')));
replaceOnce('__COHESION_UI__', read(path.join(src, 'cohesion-ui.js')));
replaceOnce('__STATS_UI__', read(path.join(src, 'stats-ui.js')));
replaceOnce('__WORKFLOW_UI__', read(path.join(src, 'workflow-ui.js')));
replaceOnce('__ITEMS_UI__', itemsJs);
replaceOnce('__SUPPLEMENTS__', read(path.join(src, 'supplements.js')));
replaceOnce('__GOBLIN_CITY__', read(path.join(src, 'goblin-city.js')));
replaceOnce('__V34_UI__', read(path.join(src, 'v34-ui.js')));
replaceOnce('__V35_UI__', read(path.join(src, 'v35-ui.js')));
replaceOnce('__V36_UI__', read(path.join(src, 'v36-ui.js')));
replaceOnce('__V37_UI__', read(path.join(src, 'v37-ui.js')));
replaceOnce('__V38_UI__', read(path.join(src, 'v38-ui.js')));
replaceOnce('__V39_UI__', read(path.join(src, 'v39-ui.js')));
replaceOnce('__V310_UI__', read(path.join(src, 'v310-ui.js')));
replaceOnce('__GUIDE_UI__', read(path.join(src, 'guide-ui.js')));
replaceOnce('</style>', cssBundle + '</style>');

const htmlBase = html;
replaceOnce('__EMBEDDED_PORTRAITS__', '{}');

fs.writeFileSync(path.join(out, 'encounter-calculator.html'), html, 'utf8');

// Also build standalone single-file HTML with all Grimoire portraits embedded inline (0 folders needed!)
const imgDir = path.join(out, 'images');
if (fs.existsSync(imgDir)) {
  const portraitFiles = fs.readdirSync(imgDir).filter(f => /^m\d{3}\.webp$/i.test(f)).sort();
  if (portraitFiles.length) {
    const portraitMap = {};
    for (const f of portraitFiles) {
      const b64 = fs.readFileSync(path.join(imgDir, f)).toString('base64');
      portraitMap['images/' + f] = 'data:image/webp;base64,' + b64;
    }
    const token = '__EMBEDDED_PORTRAITS__';
    const idx = htmlBase.indexOf(token);
    assert.ok(idx >= 0, 'Missing __EMBEDDED_PORTRAITS__ token');
    const fullHtml = htmlBase.slice(0, idx) + JSON.stringify(portraitMap) + htmlBase.slice(idx + token.length);
    const fullOut = path.join(out, 'encounter-calculator-full.html');
    fs.writeFileSync(fullOut, fullHtml, 'utf8');
    console.log('FULL STANDALONE HTML OK:', portraitFiles.length, 'portraits embedded,', (fs.statSync(fullOut).size / 1024 / 1024).toFixed(2), 'MB');
  }
}

// Check markup (exact mirror of check_encounter_markup.py)
function checkMarkup(doc) {
  // Strip script and style bodies before tag-balance check
  const stripped = doc
    .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, '$1$2')
    .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/gi, '$1$2')
    .replace(/<!--[\s\S]*?-->/g, '');
  const voidTags = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
  const stack = [];
  const ids = [];
  const anchors = [];
  const parents = {};
  const tagRe = /<\/?([A-Za-z][A-Za-z0-9-]*)([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(stripped)) !== null) {
    const raw = m[0];
    const tag = m[1].toLowerCase();
    const attrs = m[2];
    if (raw.startsWith('</')) {
      assert.ok(stack.length > 0 && stack[stack.length - 1][0] === tag, `Unbalanced closing </${tag}> near stack: ${JSON.stringify(stack.slice(-4))}`);
      stack.pop();
    } else {
      const idMatch = attrs.match(/\bid="([^"]+)"/);
      const id = idMatch ? idMatch[1] : null;
      if (id) {
        ids.push(id);
        parents[id] = stack.map(x => x[1]).filter(Boolean);
      }
      if (tag === 'a') {
        const hrefMatch = attrs.match(/\bhref="#([^"]+)"/);
        if (hrefMatch) anchors.push(hrefMatch[1]);
      }
      if (!voidTags.has(tag) && !raw.endsWith('/>')) stack.push([tag, id]);
    }
  }
  assert.equal(stack.length, 0, 'Unclosed tags: ' + JSON.stringify(stack));
  const idSet = new Set(ids);
  if (ids.length !== idSet.size) {
    const dupes = ids.filter((x, i) => ids.indexOf(x) !== i);
    assert.fail('Duplicate ids: ' + dupes.join(', '));
  }
  const refs = new Set([...doc.matchAll(/\$\('([A-Za-z][A-Za-z0-9-]*)'\)/g)].map(x => x[1]));
  const missingRefs = [...refs].filter(r => !idSet.has(r));
  assert.equal(missingRefs.length, 0, 'Missing DOM ids referenced by $(): ' + missingRefs.join(', '));
  const missingAnchors = anchors.filter(a => !idSet.has(a));
  assert.equal(missingAnchors.length, 0, 'Missing anchor ids: ' + missingAnchors.join(', '));
  assert.ok(!(parents.generatorPanel || []).includes('groupPanel'));
  assert.ok(!(parents.generatorPanel || []).includes('encounter'));
  assert.ok((parents.sourceFilter || []).includes('catalogFilters'));
  assert.ok(!(parents.activeWave || []).includes('waveDetails'));
  assert.ok((parents.saveParty || []).includes('groupPanel'));
  assert.ok((parents.saveFolder || []).includes('encounter'));
  assert.ok((parents.targetRadios || []).includes('groupPanel'));
  assert.ok(!(parents.targetRadios || []).includes('generatorPanel'));
  assert.ok((parents.sourceChoiceList || []).includes('catalogFilters'));
  assert.ok(doc.includes('версия 3.11'), 'Expected version 3.11 marker in HTML');
}

checkMarkup(html);
console.log('MARKUP OK: balanced HTML, unique ids, all $() references and nesting invariants verified');

// Generate README.txt from assemble_encounter.py template block (keeps single source of truth)
const pyText = read(path.join(root, 'tmp', 'assemble_encounter.py'));
const m1 = pyText.match(/readme='''([\s\S]*?)'''\r?\nimport csv/);
const m2 = pyText.match(/readme\+='''([\s\S]*?)'''\r?\n\(out\/'README\.txt'\)/);
assert.ok(m1 && m2, 'Could not extract README templates from assemble_encounter.py');
const coverage = JSON.parse(read(path.join(src, 'coverage.json')));
const sources = coverage.sources.filter(x => x['статблоков']);
// Count CSV records (accounting for multiline quoted fields)
function countCsvRows(text) {
  let rows = 0, inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (inQ && text[i + 1] === '"') i++;
      else inQ = !inQ;
    } else if (c === '\n' && !inQ) {
      rows++;
    }
  }
  return rows; // header is 1st line, trailing newline after last record -> exact data rows if file ends with \n
}
const cardCount = countCsvRows(csvRaw.trim()) ;
let readme = m1[1];
readme += `В базе ${cardCount} карточек: 332 существа из Тайн, дополнительные статблоки из других книг и 3 варианта шаблона толпы. Одинаковые названия из разных источников могут иметь разные правила и сохраняются раздельно. Это число карточек и вариантов, а не число уникальных видов.\n`;
readme += 'Проверены книги, дополнения и приключения в разделах 01, 07, 08 папки «Актуальное». Там, где приключение только ссылается на существо из Тайн, отдельная копия не добавляется. Шаблоны без самостоятельного статблока не превращены в выдуманных существ.\n';
for (const s of sources) readme += `- ${s['источник']}: ${s['статблоков']} исходных статблоков.\n`;
readme += m2[1];
fs.writeFileSync(path.join(out, 'README.txt'), '\uFEFF' + readme, 'utf8');

// Pack ZIP using PowerShell .NET ZipFile (ensures UTF-8 filenames and byte-exact verification)
const zipPath = path.join(out, 'Shadow_Encounter_Calculator.zip');
const psScript = `
Add-Type -AssemblyName System.IO.Compression.FileSystem
$outDir = '${out.replace(/'/g, "''")}'
$zipPath = '${zipPath.replace(/'/g, "''")}'
if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')
try {
  foreach ($name in @('encounter-calculator.html', 'monsters.csv', 'README.txt')) {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $outDir $name), $name, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
  $imgDir = Join-Path $outDir 'images'
  if (Test-Path -LiteralPath $imgDir) {
    foreach ($f in (Get-ChildItem -LiteralPath $imgDir -File -Filter '*.webp' | Sort-Object Name)) {
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, ('images/' + $f.Name), [System.IO.Compression.CompressionLevel]::NoCompression) | Out-Null
    }
  }
} finally {
  $zip.Dispose()
}
$verify = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
$verifyEntries = 0
try {
  $verifyEntries = $verify.Entries.Count
  foreach ($entry in $verify.Entries) {
    $rel = $entry.FullName -replace '/', '\\'
    $diskPath = Join-Path $outDir $rel
    if (-not (Test-Path -LiteralPath $diskPath)) { throw "Missing on disk: $rel" }
    $diskInfo = Get-Item -LiteralPath $diskPath
    if ($diskInfo.Length -ne $entry.Length) { throw "Size mismatch for $($entry.FullName)" }
    if ($entry.FullName -notlike 'images/*') {
      $ms = New-Object System.IO.MemoryStream
      $s = $entry.Open()
      $s.CopyTo($ms); $s.Dispose()
      $disk = [System.IO.File]::ReadAllBytes($diskPath)
      $arc = $ms.ToArray(); $ms.Dispose()
      for ($i = 0; $i -lt $disk.Length; $i++) { if ($disk[$i] -ne $arc[$i]) { throw "Byte mismatch for $($entry.FullName)" } }
    }
  }
} finally {
  $verify.Dispose()
}
Write-Output ("ZIP OK: " + (Get-Item -LiteralPath $zipPath).Length + " bytes (" + $verifyEntries + ")")
`;
const zipOut = execFileSync('powershell', ['-NoProfile', '-Command', psScript], { encoding: 'utf8' });
console.log(zipOut.trim());
console.log('HTML bytes:', Buffer.byteLength(html, 'utf8'), 'CSV bytes:', fs.statSync(path.join(out, 'monsters.csv')).size);
