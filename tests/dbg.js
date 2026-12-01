const {spawn}=require('child_process');
const path=require('path');
(async()=>{
const c=spawn(process.execPath,[path.resolve(__dirname,'..','server','server.js')],{env:{...process.env,PORT:'3212',HOST:'127.0.0.1'},stdio:'inherit'});
await new Promise(r=>setTimeout(r,500));
const r=await fetch('http://127.0.0.1:3212/api/init',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({societyId:'star',data:{a:1}})});
console.log(r.status,await r.text());
c.kill();
})();
