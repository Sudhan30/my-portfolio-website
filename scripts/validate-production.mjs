import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const config=JSON.parse(await readFile('firebase.json','utf8'));
assert.deepEqual(Object.keys(config),['hosting']);
assert.equal(config.hosting.public,'build');
assert.equal(config.hosting.rewrites,undefined);assert.equal(config.hosting.predeploy,undefined);
const csp=config.hosting.headers.find(entry=>entry.source==='**').headers.find(header=>header.key==='Content-Security-Policy').value;
// Parse the policy into directives. Compare the whole policy with a committed baseline, except that script-src
// may carry sha256 hashes. Those hashes must equal exactly the set of JSON-LD block hashes in the built HTML.
// A hash in any other directive, or any other change to the policy, fails. Update the baseline only as a deliberate, reviewed change.
const cspBaseline={'default-src':["'none'"],'script-src':["'self'"],'style-src':["'self'"],'style-src-attr':["'none'"],'font-src':["'self'"],'img-src':["'self'"],'connect-src':["'none'"],'frame-ancestors':["'none'"],'base-uri':["'none'"],'form-action':["'none'"],'object-src':["'none'"]};
const hashPattern=/^'sha256-[A-Za-z0-9+/=]+'$/;
const cspParts=csp.split(';').map(part=>part.trim()).filter(Boolean).map(part=>{const [name,...sources]=part.split(/\s+/);return [name,sources];});
const directives=Object.fromEntries(cspParts);
assert.equal(cspParts.length,Object.keys(directives).length,'CSP has a duplicate directive');
const scriptHashes=new Set((directives['script-src']??[]).filter(source=>hashPattern.test(source)));
const stripped={...directives,'script-src':(directives['script-src']??[]).filter(source=>!hashPattern.test(source))};
assert.deepEqual(stripped,cspBaseline,'CSP changed apart from script hashes');
const builtHashes=new Set();
const personId='https://sudharsana.dev/#person';
let js=0,css=0;
const files=await readdir('build',{recursive:true});
assert.ok(!files.some(path=>path.startsWith('design/') || /\.(pdf|docx)$/.test(path)));
for(const path of files.filter(path=>path.endsWith('.html'))) {
  const html=await readFile('build/'+path,'utf8');
  assert.doesNotMatch(html,/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,`${path}: private email`);
  assert.doesNotMatch(html,/(?:\+1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|\/home\/[^/]+\//,`${path}: private phone or local path`);
  assert.doesNotMatch(html,/résumés?|resumes?|follow the evidence|draft for factual|local preview|cloudfunctions\.net|googletagmanager|google-analytics/i);
  const notFound=path==='404.html';
  const slug=path.match(/^work\/([a-z-]+)\/index\.html$/)?.[1];
  if(notFound){
    assert.doesNotMatch(html,/rel="canonical"/);assert.doesNotMatch(html,/property="og:image"/);
    assert.match(html,/name="robots" content="noindex, nofollow"/);
  }else{
    assert.match(html,/rel="canonical" href="https:\/\/sudharsana\.dev\//);
    const image=slug?`https://sudharsana.dev/social/${slug}.png`:'https://sudharsana.dev/social.png';
    assert.ok(html.includes(`property="og:image" content="${image}"`),`${path}: og:image`);
    assert.ok(html.includes(`name="twitter:image" content="${image}"`),`${path}: twitter:image`);
    assert.match(html,/name="robots" content="index, follow"/);
  }
  let blocks=0;
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if(!match[2].trim())continue;
    assert.equal(match[1].trim(),'type="application/ld+json"',`${path}: script attributes`);
    blocks++;
    const data=JSON.parse(match[2]);
    assert.ok(Array.isArray(data['@graph']),`${path}: @graph`);
    const types=type=>data['@graph'].filter(node=>node['@type']===type);
    const [person]=types('Person');
    assert.equal(person['@id'],personId);assert.equal(person.name,'Sudharsana Rajasekaran');
    assert.ok(person.sameAs.includes('https://blog.sudharsana.dev/'));
    if(path==='index.html'){
      const [profile]=types('ProfilePage');assert.equal(profile.url,'https://sudharsana.dev/');assert.equal(profile.mainEntity['@id'],personId);
      const [app]=types('SoftwareApplication');assert.equal(app.url,'https://babblescribe.com/');assert.equal(app.creator['@id'],personId);
    }else{
      assert.equal(slug!==undefined,true,path);
      const [article]=types('Article');assert.equal(article.author['@id'],personId);
      assert.equal(article.image,`https://sudharsana.dev/social/${slug}.png`);
      assert.match(article.datePublished,/^\d{4}-\d{2}-\d{2}$/);assert.match(article.dateModified,/^\d{4}-\d{2}-\d{2}$/);
      assert.ok(article.headline&&article.description&&article.url);
      const [crumbs]=types('BreadcrumbList');
      assert.deepEqual(crumbs.itemListElement.map(item=>item.item).slice(0,2),['https://sudharsana.dev/','https://sudharsana.dev/#work']);
      assert.equal(crumbs.itemListElement.length,3);
    }
    builtHashes.add(`'sha256-${createHash('sha256').update(match[2]).digest('base64')}'`);
  }
  assert.equal(blocks,notFound?0:1,`${path}: JSON-LD block count`);
  for(const match of html.matchAll(/(?:src|href)="(\/[^"#]*)"/g)) {
    const target=match[1].split('#')[0];await readFile('build'+(target.endsWith('/')?target+'index.html':target));
  }
}
assert.deepEqual([...scriptHashes].sort(),[...builtHashes].sort(),'CSP script hashes must equal the JSON-LD block hashes in the built HTML');
for(const path of files.filter(path=>/\.(js|css)$/.test(path))) {
  const bytes=await readFile('build/'+path);
  assert.doesNotMatch(bytes.toString(),/cloudfunctions\.net|googletagmanager|google-analytics|localStorage|sessionStorage|document\.cookie/);
  if(path.endsWith('.js'))js+=gzipSync(bytes).length;else css+=gzipSync(bytes).length;
}
assert.ok(js<=100000);assert.ok(css<=40000);
const sizeOf=async path=>{const png=await readFile('build/'+path);assert.equal(png.subarray(1,4).toString(),'PNG',path);assert.equal(png.readUInt32BE(16),1200,path);assert.equal(png.readUInt32BE(20),630,path);};
await sizeOf('social.png');
const slugs=files.filter(path=>/^work\/[a-z-]+\/index\.html$/.test(path)).map(path=>path.split('/')[1]);
assert.equal(slugs.length,7);
for(const slug of slugs)await sizeOf(`social/${slug}.png`);
assert.equal(files.filter(path=>path.endsWith('.html')).length,9);
const sitemap=await readFile('build/sitemap.xml','utf8');
assert.equal(sitemap.match(/<loc>/g).length,8);assert.equal(sitemap.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g).length,8);
assert.match(await readFile('build/index.html','utf8'),/href="https:\/\/babblescribe\.com\/"/);
assert.deepEqual(config.hosting.redirects,[{source:'/work/text-to-sql',destination:'/work/ai-chat/',type:301},{source:'/work/text-to-sql/',destination:'/work/ai-chat/',type:301}]);
for(const line of (await readFile('release-artifact/files.sha256','utf8')).trim().split('\n')) {
  const [hash,path]=line.split('  ');assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash);
}
console.log(`Production checks passed: 8 public pages + 404; gzip JS ${js}B, CSS ${css}B; exact artifact verified.`);
