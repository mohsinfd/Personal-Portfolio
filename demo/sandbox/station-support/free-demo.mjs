import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { startServer } from './server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pin = JSON.parse(await fs.readFile(path.join(root,'config/dependencies/station-demo-tunnel.json'),'utf8'));
const executable = path.join(root,'.tools/cloudflared',pin.version,'cloudflared.exe');
const binary = await fs.readFile(executable).catch(()=>{throw Error('Run install-free-demo-tunnel.ps1 first. No tunnel started.');});
if (binary.length !== pin.bytes || createHash('sha256').update(binary).digest('hex') !== pin.sha256) throw Error('Tunnel binary pin mismatch. Not executed.');
const port = 8788;
await new Promise((resolve,reject)=>{
  const probe=net.createServer(); probe.once('error',()=>reject(Error('Port 8788 is already in use. No tunnel started.')));
  probe.listen(port,'127.0.0.1',()=>probe.close(resolve));
});
const folder=path.join(root,'.local/station-free-demo'); await fs.mkdir(folder,{recursive:true,mode:0o700});
const statusFile=path.join(folder,'status.json'), startFile=path.join(folder,'OPEN-OWNER-DEMO.html');
const creationSecret=randomBytes(32).toString('base64url');
const configFile=path.join(folder,'empty-tunnel-config.yml');await fs.writeFile(configFile,'{}\n',{mode:0o600});
const tunnelEnvironment={...process.env};
for(const name of Object.keys(tunnelEnvironment))if(/^(TUNNEL_|CLOUDFLARED_|NO_AUTOUPDATE)/i.test(name))delete tunnelEnvironment[name];
const tunnel=spawn(executable,['tunnel','--config',configFile,'--no-autoupdate','--loglevel','info','--url',`http://127.0.0.1:${port}`,
  '--http-host-header',`localhost:${port}`,'--protocol','http2','--edge-ip-version','4'],
  {windowsHide:true,stdio:['ignore','pipe','pipe'],env:tunnelEnvironment});
let service, origin=null, stopping=false, timer;
const started=Date.now(), expires=started+2*60*60*1000;
async function status(state) {
  await fs.writeFile(statusFile,JSON.stringify({state,public_origin:origin,port,started_at:started,expires_at:expires},null,2),{mode:0o600});
}
async function stop(code=0) {
  if(stopping)return; stopping=true; clearTimeout(timer);
  tunnel.kill(); if(service)await service.close();
  await status('offline').catch(()=>{});
  await fs.writeFile(startFile,'<!doctype html><meta charset="utf-8"><title>Demo offline</title><p>This temporary demo is offline. Restart the launcher to create a new link.</p>',{mode:0o600}).catch(()=>{});
  process.exitCode=code;
}
process.once('SIGINT',()=>stop()); process.once('SIGTERM',()=>stop());
process.once('exit',()=>tunnel.kill());
const originPromise=new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('Free tunnel did not supply an HTTPS address within 40 seconds.')),40000);
  let output='';
  const read=chunk=>{
    output=(output+chunk.toString()).slice(-32768);
    const match=output.match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com\b/);
    if(match){clearTimeout(timeout);resolve(match[0]);}
  };
  tunnel.stdout.on('data',read); tunnel.stderr.on('data',read);
  tunnel.once('error',()=>{clearTimeout(timeout);reject(Error('Could not launch pinned tunnel.'));});
  tunnel.once('exit',()=>{clearTimeout(timeout);reject(Error('Free tunnel exited before becoming ready.'));if(!stopping)stop(1);});
});
try {
  await status('starting');
  origin=await originPromise;
  if(stopping)throw Error('Demo stopped during startup.');
  service=await startServer({directory:path.join(folder,'data'),port,publicOrigin:origin,creationSecret});
  const startUrl=origin+'/#join='+creationSecret;
  await fs.writeFile(startFile,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Open the private demo</title><body style="font:20px system-ui;max-width:650px;margin:60px auto;padding:20px"><h1>Stay with me · temporary free demo</h1><p>Use fictional information only. The laptop must stay awake and online. This is not independent cloud backup.</p><p>This file contains the private capability to start a demo visit. Share supporter invitations separately inside the visit.</p><p><a referrerpolicy="no-referrer" href="${startUrl}">Open owner demonstration</a></p><p>For Android, copy this link into the app’s temporary demo connection field. No automatic clipboard or message action runs.</p></body></html>`,{mode:0o600});
  await status('ready');
  console.log('Temporary free demo started. Private owner-start link is in:');console.log(startFile);
  console.log('Keep this terminal and laptop running. Ctrl+C stops access. Maximum session: two hours.');
  timer=setTimeout(()=>stop(),Math.max(1,expires-Date.now()));
}catch(error){await stop(1);console.error(error.message);}
