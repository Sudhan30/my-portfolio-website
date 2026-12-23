import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const config=JSON.parse(await readFile('firebase.json','utf8'));
assert.deepEqual(Object.keys(config),['hosting']);
assert.equal(config.hosting.public,'build');
assert.equal(config.hosting.rewrites,undefined);assert.equal(config.hosting.predeploy,undefined);
const csp=config.hosting.headers.find(entry=>entry.source==='**').headers.find(header=>header.key==='Content-Security-Policy').value;
assert.match(csp,/connect-src 'none'/);assert.match(csp,/frame-ancestors 'none'/);assert.doesNotMatch(csp,/unsafe-inline|unsafe-eval/);
let js=0,css=0;
const files=await readdir('build',{recursive:true});
assert.ok(!files.some(path=>path.startsWith('design/') || /\.(pdf|docx)$/.test(path)));
for(const path of files.filter(path=>path.endsWith('.html'))) {
  const html=await readFile('build/'+path,'utf8');
  assert.ok(html.includes('href="https://www.reddit.com/user/sudhan03/" rel="me">Reddit</a>'), path);
  assert.doesNotMatch(html,/résumés?|resumes?|follow the evidence|draft for factual|local preview|cloudfunctions\.net|googletagmanager|google-analytics/i);
  if (/^work\/(customer-identity|affiliate-pipeline|gtm-agents)\//.test(path)) {
    const copy = html.replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(copy, /\b(?!(?:0|100)%)\d+%|\$\s*\d|\b\d+(?:\.\d+)?\s*(?:[mkb]\b|million|billion|thousand|\+)/i, path);
    assert.ok(!html.includes('story-metrics'), path);
  }
  // The shared styles come first, so that a page's own file can override them.
  const sheets=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match=>match[1]);
  assert.match(sheets[0]??'',/^\/_astro\/Base\.[\w-]+\.css$/,`${path}: Base.css first, not ${sheets.join(', ')}`);
  assert.match(html,/rel="canonical" href="https:\/\/sudharsana\.dev\//);
  for(const name of ['property="og:image"','name="twitter:image"'])assert.ok(html.includes(`${name} content="https://sudharsana.dev/social-crew.png"`),path);
  for(const name of ['property="og:image:alt"','name="twitter:image:alt"'])assert.match(html,new RegExp(`${name} content="[^"]+"`),path);
  if(path!=='404.html')assert.match(html,/name="robots" content="index, follow"/);
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if(!match[2].trim())continue;
    assert.match(match[1],/application\/ld\+json/);
    const data=JSON.parse(match[2]);assert.equal(data.author.name,'Sudharsana Rajasekaran');
    assert.equal(data.author['@id'],'https://sudharsana.dev/#person');
    assert.ok(data.author.sameAs.includes('https://blog.sudharsana.dev/'));
    assert.ok(data.author.sameAs.includes('https://www.reddit.com/user/sudhan03/'));
    const app=data.author.subjectOf.find(item=>item['@type']==='SoftwareApplication');
    assert.equal(app.url,'https://babblescribe.com/');assert.equal(app.creator['@id'],data.author['@id']);
    assert.ok(csp.includes(`'sha256-${createHash('sha256').update(match[2]).digest('base64')}'`));
  }
  for(const match of html.matchAll(/(?:src|href)="(\/[^"#]*)"/g)) {
    const target=match[1].split(/[#?]/)[0];await readFile('build'+(target.endsWith('/')?target+'index.html':target));
  }
}
// three.js and the stage are one shared chunk, and each paper object is its own.
// All are fetched after the page and sit outside the page budget.
const scripts=files.filter(path=>path.endsWith('.js'));
const shared=[];for(const path of scripts)if((await readFile('build/'+path,'utf8')).includes('WebGLRenderer'))shared.push(path);
assert.equal(shared.length,1,'one three.js chunk');
assert.ok(gzipSync(await readFile('build/'+shared[0])).length<=160000);
const objects=scripts.filter(path=>/^_astro\/(answer|stream|signals|records|path|phone|tower|notebook|bench)\.[\w-]+\.js$/.test(path));
assert.equal(objects.length,9,'one chunk per paper object, and no spares');
for(const path of objects)assert.ok(gzipSync(await readFile('build/'+path)).length<=12000,path);
const lazy=[...shared,...objects,...scripts.filter(path=>/^_astro\/(scene|room|live|mount|model|pointer)\.[\w-]+\.js$/.test(path))];
for(const path of files.filter(path=>path.endsWith('.html'))) {
  const html=await readFile('build/'+path,'utf8');
  for(const chunk of lazy)assert.ok(!html.includes(chunk),`${path}: ${chunk}`);
}
for(const path of files.filter(path=>/\.(js|css)$/.test(path))) {
  const bytes=await readFile('build/'+path);
  assert.doesNotMatch(bytes.toString(),/cloudfunctions\.net|googletagmanager|google-analytics|localStorage|sessionStorage|document\.cookie/);
  if(lazy.includes(path))continue;
  if(path.endsWith('.js'))js+=gzipSync(bytes).length;else css+=gzipSync(bytes).length;
}
assert.ok(js<=100000);assert.ok(css<=40000);
const sitemap=await readFile('build/sitemap.xml','utf8');
// The three list pages: own head, sitemap entry, one heading, and no link to the
// two stories the owner keeps off them.
const heads=new Set();
for(const route of ['work','ai','projects']) {
  const html=await readFile(`build/${route}/index.html`,'utf8');
  assert.equal(html.match(/<h1\b/g).length,1,route);
  assert.ok(sitemap.includes(`<loc>https://sudharsana.dev/${route}/</loc>`),route);
  assert.match(html,new RegExp(`rel="canonical" href="https://sudharsana\\.dev/${route}/"`));
  heads.add(html.match(/<title>[^<]*<\/title>/)[0]).add(html.match(/name="description" content="[^"]*"/)[0]);
  assert.doesNotMatch(html.slice(html.indexOf('<main'),html.indexOf('</main>')),/\/work\/(freshprobe|ai-chat)\//,route);
}
assert.equal(heads.size,6);
// Every internal link, including its fragment, leads somewhere.
for(const path of files.filter(path=>path.endsWith('.html'))) {
  const html=await readFile('build/'+path,'utf8');
  for(const [,target,fragment] of html.matchAll(/href="(\/[^"#?]*)#([^"]+)"/g)) {
    const page=await readFile('build'+(target.endsWith('/')?target+'index.html':target),'utf8');
    assert.ok(page.includes(`id="${fragment}"`),`${path}: ${target}#${fragment}`);
  }
}
// The versioned share image, and the old addresses serving the same picture.
const social=await readFile('build/social-cards.png');assert.equal(social.subarray(1,4).toString(),'PNG');
assert.equal(social.readUInt32BE(16),1200);assert.equal(social.readUInt32BE(20),630);
assert.ok(social.length<=300*1024);
for(const name of ['social.png','social-crew.png'])assert.ok(social.equals(await readFile('build/'+name)),name);
assert.equal(files.filter(path=>path.endsWith('.html')).length,12);
assert.equal(sitemap.match(/<loc>/g).length,11);assert.equal(sitemap.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g).length,11);
const home=await readFile('build/index.html','utf8');
assert.equal(home.match(/data-room=/g)?.length,6,'six rooms');
assert.ok(home.includes('Three paper agents on a data platform check one answer.'),'share description');
assert.deepEqual(config.hosting.redirects,[{source:'/work/text-to-sql',destination:'/work/ai-chat/',type:301},{source:'/work/text-to-sql/',destination:'/work/ai-chat/',type:301}]);
for(const line of (await readFile('release-artifact/files.sha256','utf8')).trim().split('\n')) {
  const [hash,path]=line.split('  ');assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash);
}
console.log(`Production checks passed: 11 public pages + 404; gzip JS ${js}B, CSS ${css}B; exact artifact verified.`);
