const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {execFileSync,spawnSync}=require("node:child_process");

const root=path.resolve(__dirname,"..");
const revision="96ca271d63e6d8dac6a4f0607ab85a20f6fd21f1";
const git=(args,options={})=>execFileSync("git",args,{cwd:root,...options});

function preparePrevious(configured){
 if(configured){
   const directory=path.resolve(configured);
   if(!fs.existsSync(path.join(directory,"game/index.html")))throw Error("POKETREE_PREVIOUS_BUILD must contain game/index.html.");
   return {directory,remove(){}};
 }
 try{git(["cat-file","-e",revision+"^{commit}"],{stdio:"ignore"});}
 catch{git(["fetch","--no-tags","--no-write-fetch-head","--depth=1","origin",revision],{stdio:"inherit"});}
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),"poketree-previous-"));
 const remove=()=>fs.rmSync(directory,{recursive:true,force:true});
 try{
   const archive=git(["archive",revision,"game"],{maxBuffer:16*1024*1024});
   execFileSync("tar",["-x","-C",directory],{input:archive});
   return {directory,remove};
 }catch(e){remove();throw e;}
}

if(require.main===module){
 let previous;
 try{
   previous=preparePrevious(process.env.POKETREE_PREVIOUS_BUILD);
   console.log(process.env.POKETREE_PREVIOUS_BUILD?"Testing supplied previous build":`Testing previous build ${revision}`);
   const result=spawnSync(process.execPath,[path.join(root,"tests/browser-smoke.cjs")],{
     cwd:root,stdio:"inherit",env:{...process.env,POKETREE_PREVIOUS_BUILD:previous.directory}
   });
   if(result.error)throw result.error;
   process.exitCode=result.status??1;
 }catch(e){
   console.error("Previous-build compatibility check failed:",e.message);
   process.exitCode=1;
 }finally{previous?.remove();}
}
module.exports={preparePrevious};
