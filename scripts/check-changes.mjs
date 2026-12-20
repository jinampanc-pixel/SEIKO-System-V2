import {execFileSync,spawnSync} from 'node:child_process';
import {appendFileSync,existsSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {releaseState} from './release-state.mjs';

// Unknown paths and business logic always require full validation.
const areas={
  navigation:{
    files:['scroll-back-controls.tsx','app-back-link.tsx','global-navigation.css','brand-header-final.css','menu-arrangement.css'],
    tests:['navigation-contract','seiko-final-routing-contract'],
    browser:['back-navigation','order-page-audit','home-workspace','responsive-audit --mobile-device']
  },
  setup:{
    files:['order-setup-dialogs.css','order-setup-polish.css','order-compact-ux.css'],
    tests:['order-rules','order-workflow'],
    browser:['setup-dialogs','order-rules','order-page-audit','variable-rates']
  },
  entries:{
    files:['order-sheet-workspace.css','order-overview.css','order-workflow.css','person-lookup.css'],
    tests:['order-sheets','order-sheet-client','order-workflow','people-runtime'],
    browser:['order-page-audit','person-context','shared-measurements','google-sheets --mobile-device','selected-people','order-workflow','large-orders']
  },
  catalog:{
    files:['garment-catalog.css'],tests:['garment-catalog'],browser:['catalog','setup-dialogs']
  },
  production:{
    files:['production.css'],tests:['production-handoffs'],
    browser:['production-handoffs','production-pagination','responsive-audit --mobile-device']
  }
};
const unique=list=>[...new Set(list)];
const byFile=new Map(Object.entries(areas).flatMap(([key,a])=>a.files.map(f=>['app/'+f,key])));

export function plan(files,trusted=true){
  const full={scope:'full',tests:[],browser:[]};
  if(!trusted||!files.length)return full;
  const runtime=files.filter(f=>!/^(README\.md|AGENTS\.md|docs\/(?!architecture\/).+\.md)$/.test(f));
  if(!runtime.length)return {...full,scope:'docs'};
  const keys=unique(runtime.map(f=>byFile.get(f))).sort();
  if(keys.includes(undefined)||keys.length>2)return full;
  return {
    scope:keys.join(','),
    tests:unique(['architecture-contract','chevron-contract',...keys.flatMap(k=>areas[k].tests)]),
    browser:unique([...keys.flatMap(k=>areas[k].browser),'responsive-audit'])
  };
}

export function focused(scope){
  const keys=scope.split(',');
  if(!keys.every(k=>Object.hasOwn(areas,k)))throw Error('Unknown validation scope');
  const selected=plan(keys.map(k=>'app/'+areas[k].files[0]));
  if(selected.scope!==scope)throw Error('Invalid validation scope');
  return selected;
}

const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trimEnd();
const paths=s=>s.split('\0').filter(Boolean);
export function changed(base){
  if(base!==undefined){
    if(!/^[a-f0-9]{40}$/.test(base)||git('rev-parse','HEAD^1')!==base)throw Error('Unverified base');
    return paths(git('diff','--no-renames','--name-only','-z',base,'HEAD'));
  }
  return unique([...paths(git('diff','--no-renames','--name-only','-z','HEAD')),...paths(git('ls-files','--others','--exclude-standard','-z'))]);
}

async function verifiedBase(base){
  const url='https://api.github.com/repos/'+process.env.GITHUB_REPOSITORY+'/actions/workflows/ci.yml/runs?head_sha='+base+'&event=push&branch=main&per_page=5';
  const response=await fetch(url,{headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN},signal:AbortSignal.timeout(10000)});
  if(!response.ok)return false;
  return releaseState(base,base,(await response.json()).workflow_runs)==='ready';
}

async function selectCI(){
  const push=process.env.GITHUB_EVENT_NAME==='push';
  let files,result=plan([]);
  try{
    const base=push?process.env.BEFORE:git('rev-parse','HEAD^1');
    if(!base)throw Error('Missing base');
    files=changed(base);
    const candidate=plan(files);
    if(candidate.scope!=='full'&&await verifiedBase(base))result=candidate;
  }catch{console.log('Could not verify a passing base. Running all checks.');}
  const backup=push&&(!files||files.some(f=>f.startsWith('docs/backup-site/')||['wrangler.backup-info.jsonc','.github/workflows/ci.yml'].includes(f)));
  appendFileSync(process.env.GITHUB_OUTPUT,'scope='+result.scope+'\nbackup_pages='+backup+'\n');
  const message='Validation scope: '+result.scope;
  console.log(message);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,message+'\n');
}

// Read only the files being committed. No install, build or test discovery.
export function syntaxErrors(ts,file,source){
  const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,false);
  return tree.parseDiagnostics.map(d=>{
    const {line,character}=tree.getLineAndCharacterOfPosition(d.start??0);
    return file+':'+(line+1)+':'+(character+1)+' '+ts.flattenDiagnosticMessageText(d.messageText,' ');
  });
}

async function preflight(files,staged){
  const diffs=staged?[['diff','--cached','--check']]:[['diff','--check'],['diff','--cached','--check']];
  for(const args of diffs)execFileSync('git',args,{stdio:'inherit'});
  const code=files.filter(f=>/\.[cm]?[jt]sx?$/i.test(f)&& (staged||existsSync(f)));
  if(!code.length)return;
  let ts;
  try{ts=(await import('typescript')).default;}
  catch(error){
    if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;
    console.warn('TypeScript unavailable locally. Syntax checks deferred to CI.');
    return;
  }
  const errors=[];
  for(const file of code){
    const source=staged?execFileSync('git',['show',':'+file],{encoding:'utf8',maxBuffer:16*1024*1024}):readFileSync(file,'utf8');
    errors.push(...syntaxErrors(ts,file,source));
    if(errors.length>=5)break;
  }
  if(errors.length)throw Error(errors.slice(0,5).join('\n'));
  console.log('Syntax passed for '+code.length+' source files.');
}

function run(args){
  const proc=spawnSync(process.execPath,args,{stdio:'inherit'});
  if(proc.error)throw proc.error;
  if(proc.status!==0)process.exit(proc.status||1);
}

async function main(){
  const [mode,scope]=process.argv.slice(2);
  if(mode==='--ci')return selectCI();
  if(mode==='--browser'){
    for(const item of focused(scope).browser)run(item==='catalog'?['tests/catalog-browser.cjs']:['tests/stabilization-smoke.cjs',...('--'+item).split(' ')]);
    return;
  }
  if(mode==='--contracts')return run(['--test',...focused(scope).tests.map(n=>'tests/'+n+'.test.mjs')]);
  if(mode&&!['--check','--staged'].includes(mode))throw Error('Unknown option');
  const staged=mode==='--staged';
  const files=staged?paths(git('diff','--cached','--no-renames','--name-only','-z')):changed();
  if(!files.length){console.log(staged?'Nothing staged.':'Clean working tree.');return;}
  const result=plan(files);
  console.log(files.length+' changed files. Expected CI scope: '+result.scope);
  if(!mode){if(result.browser.length)console.log('Browser checks: '+result.browser.join(', '));return;}
  const present=staged?paths(git('diff','--cached','--no-renames','--diff-filter=d','--name-only','-z')):files;
  await preflight(present,staged);
  console.log('Whitespace passed. GitHub runs the selected validation after push.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
