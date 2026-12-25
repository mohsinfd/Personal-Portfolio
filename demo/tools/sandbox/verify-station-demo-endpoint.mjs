import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const java=path.join(root,'../nyaya-saathi/.tools/java/bin');
const folder=path.join(root,'.local/station-endpoint-'+randomUUID());await fs.mkdir(folder,{recursive:true});
const prefix='https://calm-synthetic-demo.trycloudflare.com', secret='x'.repeat(43), good=prefix+'/#join='+secret;
const bad=[null,'',prefix,good+' ', ' '+good,good+'\n',good.replace('https:','http:'),good.replace('https:','javascript:'),
  good.replace('.com','.com.evil.test'),good.replace('trycloudflare','trycloudflare-evil'),good.replace('calm-synthetic-demo','bad_host'),
  good.replace('calm-synthetic-demo',''),good.replace('calm-synthetic-demo','-leading'),good.replace('https://','https://user@'),
  good.replace('https://','https://user:password@'),good.replace('.com/','.com:80/'),good.replace('.com/','.com:444/'),
  good.replace('/#','/support#'),good.replace('/#','// #'),good.replace('/#','/?query=yes#'),good.replace('#join=','#role='),
  prefix+'/#join='+'x'.repeat(42),prefix+'/#join='+'x'.repeat(44),good+'&unexpected=yes',good.replace('calm','%63alm'),
  good.replace('.com/','.com./'),good.replace('calm-synthetic-demo','127.0.0.1'), 'https://127.0.0.1/#join='+secret,
  'file:///tmp/demo#join='+secret,good+'%00',prefix+'/#join=%78'+secret.slice(1)];
const harness=`package org.nyayasaathi.prototype.solod0;
public final class EndpointHarness { public static void main(String[] a) {
int checks=0;String[] bad=new String[]{${bad.map(v=>v===null?'null':JSON.stringify(v)).join(',')}};
for(String value:bad){if(StationDemoEndpoint.remoteOrigin(value)!=null)throw new AssertionError("Accepted invalid endpoint at "+checks);checks++;}
String[] good=new String[]{${[good,good.replace('.com/','.com:443/'),good.replace('/#','#')].map(JSON.stringify).join(',')}};
for(String value:good){if(!${JSON.stringify(prefix)}.equals(StationDemoEndpoint.remoteOrigin(value)))throw new AssertionError("Rejected endpoint");checks++;}
System.out.println("PASS ACTUAL_JAVA_ENDPOINT_ASSERTIONS="+checks);}}`;
const file=path.join(folder,'EndpointHarness.java');await fs.writeFile(file,harness);
for(const [exe,args]of[
  ['javac.exe',['-encoding','UTF-8','-d',folder,path.join(root,'apps/android/src/main/java/org/nyayasaathi/prototype/solod0/StationDemoEndpoint.java'),file]],
  ['java.exe',['-cp',folder,'org.nyayasaathi.prototype.solod0.EndpointHarness']]]){
  const result=spawnSync(path.join(java,exe),args,{encoding:'utf8'});if(result.stdout)process.stdout.write(result.stdout);
  if(result.stderr)process.stderr.write(result.stderr);assert.equal(result.status,0,exe);
}
