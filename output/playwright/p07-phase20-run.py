from pathlib import Path
import subprocess,sys,json,re,time,urllib.request
name=sys.argv[1]
cli=['/Users/mohamedabdelkareem/.codex/skills/playwright/scripts/playwright_cli.sh','-s=p07-phase20','run-code']
def run(case):
 path=Path(f'output/verification/p07-phase20/{case}-result.log')
 if path.exists():
  n=1
  while path.with_suffix(f'.attempt{n}.log').exists():n+=1
  path.rename(path.with_suffix(f'.attempt{n}.log'))
 code=Path(f'output/playwright/p07-phase20-{case}.cjs').read_text().strip().removesuffix(';')
 with path.open('w') as log: result=subprocess.run(cli+[code],stdout=log,stderr=subprocess.STDOUT)
 body=path.read_text()
 if result.returncode or '### Error' in body: raise RuntimeError(f'{case} failed: {body[:400]}')
 match=re.search(r'### Result\n([^\n]+)',body)
 return json.loads(match[1]) if match else {}
if name!='pace':
 budget=run('pace')['headers'].get('ratelimit','')
 remaining=re.search(r'r=(\d+); t=(\d+)',budget)
 if remaining and int(remaining[1])<80:
  delay=int(remaining[2])+1
  print(f'Waiting {delay}s from actual limiter guidance',flush=True)
  while delay: chunk=min(30,delay);time.sleep(chunk);delay-=chunk
if name in ['journeys-e','fallback']:run('login-reader')
if name=='visits':
 subprocess.run(['node','--conditions=development','--import','./apps/api/node_modules/tsx/dist/loader.mjs','output/playwright/p07-phase20-fixture-control.mjs','reset-progress','reader-a@p07.example.test'],stdout=subprocess.DEVNULL,check=True)
 request=urllib.request.Request('http://127.0.0.1:4102/replace-page',data=json.dumps({'chapterNumber':3,'assetIndex':0}).encode(),headers={'content-type':'application/json'})
 with urllib.request.urlopen(request) as response: response.read()
if name=='fallback':
 request=urllib.request.Request('http://127.0.0.1:4102/replace-page',data=json.dumps({'chapterNumber':13,'assetIndex':8}).encode(),headers={'content-type':'application/json'})
 with urllib.request.urlopen(request) as response: response.read()
 with Path('output/verification/p07-phase20/fallback-precondition.log').open('w') as log:
  subprocess.run(['node','--conditions=development','--import','./apps/api/node_modules/tsx/dist/loader.mjs','output/playwright/p07-phase20-fixture-control.mjs','restore-text'],stdout=log,stderr=subprocess.STDOUT,check=True)
result=run(name)
if name=='admin-create':
 created=result['adminBrowserCreatedAndPublished']
 Path('output/playwright/p07-phase20-admin-created.json').write_text(json.dumps(result,indent=2)+'\n')
 p=Path('output/playwright/p07-phase20-journeys-e.cjs');s=p.read_text();a=s.index('  const created =');b=s.index('  const assert',a);p.write_text(s[:a]+'  const created = '+json.dumps(created)+';\n'+s[b:])
 p=Path('output/playwright/p07-phase20-admin-preview.cjs');s=p.read_text().replace('c616ff1f-f1c8-42b7-aca0-e8331454266d',created[0]['workId']).replace('25c73fac-726c-4616-95ed-b52f4b201f69',created[0]['chapterId']);p.write_text(s)
print(name,'PASS',flush=True)
