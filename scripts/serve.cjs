const fs=require("node:fs/promises");
const http=require("node:http");
const path=require("node:path");

const root=path.resolve(__dirname,"..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",
 ".css":"text/css; charset=utf-8",".json":"application/json",".txt":"text/plain; charset=utf-8",
 ".png":"image/png",".svg":"image/svg+xml",".webp":"image/webp"};

function inside(base,file){
 const relative=path.relative(base,file);
 return relative!==""&&!path.isAbsolute(relative)&&relative!==".."&&!relative.startsWith(".."+path.sep);
}

function createStaticServer(resolveRoute){
 return http.createServer(async(req,res)=>{
   if(!["GET","HEAD"].includes(req.method)){res.writeHead(405,{Allow:"GET, HEAD"}).end();return;}
   let route;
   try{route=decodeURIComponent(req.url.split("?")[0]);}catch{res.writeHead(400).end();return;}
   // Inspect the raw decoded path before any normalization.
   if(!route.startsWith("/")||route.includes("//")||/[\\:\x00-\x1f]/.test(route)||
      route.split("/").some(part=>part.startsWith("."))){
     res.writeHead(403).end();return;
   }
   const target=resolveRoute(route);
   if(!target){res.writeHead(404).end();return;}
   const {base,file}=target;
   try{
     const [realBase,realFile]=await Promise.all([fs.realpath(base),fs.realpath(path.resolve(base,file))]);
     if(!inside(realBase,realFile)){res.writeHead(403).end();return;}
     const stat=await fs.stat(realFile);
     if(!stat.isFile()){res.writeHead(404).end();return;}
     const body=req.method==="HEAD"?null:await fs.readFile(realFile);
     res.writeHead(200,{"Content-Type":mime[path.extname(realFile)]||"application/octet-stream",
       "Content-Length":body?.length??stat.size,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
     res.end(body);
   }catch(e){res.writeHead(e.code==="ENOENT"||e.code==="ENOTDIR"?404:500).end();}
 });
}
function staticRoute(base,route){
 return {base,file:route.slice(1)+(route.endsWith("/")?"index.html":"")};
}
function devRoute(repo,route){
 if(route==="/"||route==="/index.html")return {base:repo,file:"index.html"};
 if(route==="/게임/"||route==="/게임/index.html")return {base:path.join(repo,"legacy"),file:"old-game-index.html"};
 if(route.startsWith("/game/"))return staticRoute(path.join(repo,"game"),route.slice("/game".length));
 return null;
}

if(require.main===module){
 const {values}=require("node:util").parseArgs({options:{preview:{type:"boolean"},port:{type:"string"}}});
 const port=Number(values.port??process.env.PORT??(values.preview?4173:3000));
 if(!Number.isInteger(port)||port<1||port>65535)throw Error("Port must be an integer between 1 and 65535.");
 const site=path.join(root,"_site");
 if(values.preview&&!require("node:fs").existsSync(path.join(site,"index.html")))
   throw Error("Run npm run build before npm run preview.");
 const server=createStaticServer(route=>values.preview?staticRoute(site,route):devRoute(root,route));
 server.listen(port,"127.0.0.1",()=>{
   console.log(`${values.preview?"Pages artifact":"Development source"}: http://127.0.0.1:${port}/game/`);
 });
}
module.exports={createStaticServer,staticRoute,devRoute};
