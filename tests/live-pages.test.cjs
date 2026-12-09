const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const http=require("node:http");
const {spawn}=require("node:child_process");

const sha="a".repeat(40);
const routes=["","game/","game/index.html","game/style.css","game/data.js","game/game.js",
  "%EA%B2%8C%EC%9E%84/index.html","deploy-revision.txt"];

async function check(t,{missing=[],revision=sha}={}){
  const hits=[];
  const server=http.createServer((req,res)=>{
    const route=req.url?.replace(/^\/poketree\//,"");
    hits.push(route);
    res.statusCode=routes.includes(route)&&!missing.includes(route)?200:404;
    res.end(route==="deploy-revision.txt"?revision+"\n":"page");
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const bin=fs.mkdtempSync(path.join(os.tmpdir(),"pages-check-"));
  t.after(()=>fs.rmSync(bin,{recursive:true,force:true}));
  fs.writeFileSync(path.join(bin,"sleep"),"#!/bin/sh\nexit 0\n",{mode:0o755});
  const child=spawn("bash",[path.resolve(__dirname,"../scripts/check-live-pages.sh")],{
    env:{...process.env,PATH:bin+path.delimiter+process.env.PATH,
      PAGES_BASE_URL:`http://127.0.0.1:${server.address().port}/poketree`,EXPECTED_SHA:sha}
  });
  let output="";
  child.stdout.on("data",chunk=>{output+=chunk;});
  child.stderr.on("data",chunk=>{output+=chunk;});
  const code=await new Promise((resolve,reject)=>{
    child.on("error",reject);
    child.on("close",resolve);
  });
  return {code,output,hits};
}

test("live Pages check sends encoded legacy URL and requires HTTP 200 and the expected SHA",async t=>{
  const {code,output,hits}=await check(t);
  assert.equal(code,0,output);
  assert.deepEqual(hits,routes);
  assert.match(output,new RegExp("Live Pages URLs and deployed revision verified: "+sha));
});

test("live Pages check rejects branch deployment missing both artifact-only files",async t=>{
  const {code,output,hits}=await check(t,{missing:[routes.at(-2),routes.at(-1)]});
  assert.equal(code,1,output);
  assert.match(output,/%EA%B2%8C%EC%9E%84\/index\.html HTTP 404/);
  assert.match(output,/deploy-revision\.txt HTTP 404/);
  assert.equal(hits.filter(route=>route==="deploy-revision.txt").length,12);
});

test("live Pages check rejects an HTTP 200 marker from another deployment",async t=>{
  const {code,output}=await check(t,{revision:"b".repeat(40)});
  assert.equal(code,1,output);
  assert.match(output,/published revision b+ != expected a+/);
});
