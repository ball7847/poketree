const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const http=require("node:http");
const {createStaticServer,devRoute}=require("../scripts/serve.cjs");
const {preparePrevious}=require("../scripts/test-compat.cjs");

function temp(t){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),"poketree-tools-test-"));
 t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 return directory;
}
function request(server,route,method){
 return new Promise((resolve,reject)=>{
   const req=http.request({host:"127.0.0.1",port:server.address().port,path:route,method},res=>{
     let body="";
     res.setEncoding("utf8");
     res.on("data",part=>body+=part);
     res.on("end",()=>resolve({status:res.statusCode,body}));
   });
   req.on("error",reject);
   req.end();
 });
}

test("development server serves live game files and the legacy route without exposing project files",async t=>{
 const dir=temp(t),repo=path.join(dir,"repo");
 fs.mkdirSync(path.join(repo,"game"),{recursive:true});
 fs.mkdirSync(path.join(repo,"legacy"));
 fs.writeFileSync(path.join(repo,"index.html"),"landing");
 fs.writeFileSync(path.join(repo,"game/index.html"),"first");
 fs.writeFileSync(path.join(repo,"legacy/old-game-index.html"),"legacy");
 fs.writeFileSync(path.join(dir,"private"),"private");
 fs.symlinkSync(path.join(dir,"private"),path.join(repo,"game/outside"));
 const server=createStaticServer(route=>devRoute(repo,route));
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 assert.deepEqual(await request(server,"/game/"),{status:200,body:"first"});
 fs.writeFileSync(path.join(repo,"game/index.html"),"second");
 assert.deepEqual(await request(server,"/game/"),{status:200,body:"second"});
 assert.deepEqual(await request(server,"/%EA%B2%8C%EC%9E%84/index.html"),{status:200,body:"legacy"});
 for(const [route,status] of [["/package.json",404],["/.git/config",403],["/game/%2e%2e/index.html",403],
   ["/game/%5C..%5Cprivate",403],["/game/outside",403],["/game/%cc",400]]){
   assert.equal((await request(server,route)).status,status,route);
 }
 assert.deepEqual(await request(server,"/game/","HEAD"),{status:200,body:""});
 assert.equal((await request(server,"/game/","POST")).status,405);
});

test("compatibility override is validated and never removed",t=>{
 const dir=temp(t);
 assert.throws(()=>preparePrevious(dir),/game\/index.html/);
 fs.mkdirSync(path.join(dir,"game"));
 fs.writeFileSync(path.join(dir,"game/index.html"),"prior build");
 const previous=preparePrevious(dir);
 assert.equal(previous.directory,dir);
 previous.remove();
 assert.equal(fs.readFileSync(path.join(dir,"game/index.html"),"utf8"),"prior build");
});
