import assert from "node:assert/strict";

const origin = process.argv[2] ?? "http://127.0.0.1:3127";
const canonical = "https://www.goeast.ai";
const hub = "/china-arrival-guide";
const product = "/shanghai-arrival-check";
const cities = { shanghai: ["PVG", "SHA"], beijing: ["PEK", "PKX"], guangzhou: ["CAN"], chongqing: ["CKG"], chengdu: ["TFU", "CTU"] };
async function get(path, status = 200) {
  const response = await fetch(origin + path, { headers: { "User-Agent": "Googlebot" } });
  assert.equal(response.status, status, path);
  if (status === 200 && process.env.EXPECT_NOINDEX === "1") {
    assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/, path);
  }
  return response.text();
}
const link = (html, path) => assert.ok([...html.matchAll(/<a\b[^>]*>/g)].some(([tag]) => tag.includes('href="' + path + '"')), "HTML link missing: " + path);
const meta = (html, path) => {
  assert.ok(html.includes('rel="canonical" href="' + canonical + path + '"'), "Wrong canonical: " + path);
  assert.ok(html.includes('property="og:url" content="' + canonical + path + '"'), "Wrong share URL: " + path);
};
link(await get("/"), hub);
link(await get("/china-travel-guide"), hub);
const hubHtml = await get(hub);
meta(hubHtml, hub);
link(hubHtml, product);
const sitemap = await get("/sitemap.xml");
const llms = await get("/llms.txt");
const llmsFull = await get("/llms-full.txt");
for (const path of [hub, product, ...Object.keys(cities).map(city => hub + "/" + city)]) {
  assert.ok(sitemap.includes("<loc>" + canonical + path + "</loc>"), "Missing sitemap entry: " + path);
  for (const manifest of [llms, llmsFull]) assert.ok(manifest.includes("(" + canonical + path + ")"), "Missing discovery entry: " + path);
}
meta(await get(product), product);
for (const [slug, codes] of Object.entries(cities)) {
  const path = hub + "/" + slug;
  link(hubHtml, path);
  const html = await get(path);
  meta(html, path);
  link(html, hub);
  for (const code of codes) assert.ok(html.includes(code), "Missing airport " + code);
  assert.match(html, /<time dateTime="\d{4}-\d{2}-\d{2}"/);
  if (slug === "guangzhou") {
    assert.match(html, /post_43024\.html/);
    assert.doesNotMatch(html, /post_39621\.html/);
  }
  if (slug === "chengdu") {
    assert.match(html, /cdairport\.com\/traffic3\.aspx\?t=36/);
    assert.match(html, /Terminal 2 East/);
    assert.doesNotMatch(html, /wcrt\.uic\.org/);
  }
  assert.ok([...html.matchAll(/<h1\b/g)].length === 1, "City guide must have one main heading");
  assert.ok(!html.includes('href="/shanghai-arrival-check/order"'), "Guides must not link to order intake");
}
await get(hub + "/not-a-city", 404);
console.log("Arrival discovery HTTP contract passed");
