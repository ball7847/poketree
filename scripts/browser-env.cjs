const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");

function chromePath(){
 const configured=process.env.POKETREE_CHROMIUM_PATH;
 if(configured){
   const executable=path.resolve(configured);
   if(fs.statSync(executable).isFile()){
     fs.accessSync(executable,fs.constants.X_OK);
     return executable;
   }
   throw Error("POKETREE_CHROMIUM_PATH must identify a Chrome/Chromium executable.");
 }
 for(const dir of (process.env.PATH||"").split(path.delimiter).filter(Boolean)){
   for(const name of ["google-chrome","google-chrome-stable","chromium","chromium-browser","chrome"]){
     const executable=path.resolve(dir,name+(process.platform==="win32"?".exe":""));
     try{
       if(!fs.statSync(executable).isFile())continue;
       fs.accessSync(executable,fs.constants.X_OK);
       return executable;
     }catch{/* Look for the next executable on PATH. */}
   }
 }
 throw Error("Chrome/Chromium not found on PATH. Set POKETREE_CHROMIUM_PATH to its executable.");
}

if(require.main===module){
 console.log("Node",process.version);
 const npm=process.env.npm_execpath;
 if(npm)console.log("npm",execFileSync(process.execPath,[npm,"--version"],{encoding:"utf8"}).trim());
 console.log("playwright-core",require("playwright-core/package.json").version);
 const executable=chromePath();
 console.log("Browser",execFileSync(executable,["--version"],{encoding:"utf8"}).trim());
 console.log("Executable",executable);
}
module.exports={chromePath};
