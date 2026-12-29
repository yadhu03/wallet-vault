const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x
const equal=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b))
function combine(base,local,remote){
 const choose=(b,l,r)=>{if(equal(l,r)||equal(b,r))return l;if(equal(b,l))return r;throw Error('conflict')}
 const list=k=>{
 let [b,l,r]=[base,local,remote].map(x=>new Map(x[k].map(o=>[o.id,o])))
 return [...new Set([...r.keys(),...l.keys()])].map(i=>choose(b.get(i),l.get(i),r.get(i))).filter(Boolean)
 }
 const result={allow:choose(base.allow,local.allow,remote.allow),g:list('g'),t:list('t')}
 if(!valid(result))throw Error('conflict')
 return result
}
const syncButton=$('#sync'),copy=x=>JSON.parse(JSON.stringify(x))
const client=window.WalletSupabase(window.walletConfig.url,window.walletConfig.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})
let owner='',base=fresh(),rev=0,busy=false,ready=false,seq=0,again=false,account='',cacheKey='',blocked=false,authBusy=false,gateMode='',recovering=false,storageFailed=false
function status(s){syncButton.textContent=s}
function readStored(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}
function snapshot(){if(!cacheKey)return false;try{localStorage.setItem(cacheKey,JSON.stringify({base,rev,data:db}));storageFailed=false;return true}catch{storageFailed=true;status('Storage full · Back up');return false}}
function save(){if(!ready)return;seq++;snapshot();dlg.close();render();status('Saving…');sync()}
function authPage(mode='login',note=''){
 if(gateMode===mode&&!note)return
 gateMode=mode;ready=false;owner='';account='';db=fresh();base=fresh();rev=0;cacheKey='';page=0;blocked=false;dlg.close();$('nav').innerHTML='';$('.bell').hidden=true;status('Not signed in');syncButton.hidden=true
 const isReset=mode==='reset',isNew=mode==='signup',isRecovery=mode==='recovery'
 main.innerHTML='<section class="auth-card"><div class=tag>Wallet Vault</div><h1>'+ (isRecovery?'Set new password':isReset?'Reset password':isNew?'Create your account':'Sign in to your vault')+'</h1><p>Your wallet is private. Use the same email on your Mac and iPhone.</p><form class=stack id=authForm>'+(!isRecovery?'<label>Email<input type=email name=email autocomplete=email required placeholder="you@example.com"></label>':'')+(!isReset?'<label>Password<input type=password name=password '+(isNew||isRecovery?'minlength=8 autocomplete=new-password':'autocomplete=current-password')+' required placeholder="'+(isNew||isRecovery?'At least 8 characters':'Enter password')+'"></label>':'')+'<button class=primary type=submit>'+ (isRecovery?'Update password':isReset?'Send reset email':isNew?'Create account':'Sign in')+'</button></form><p id=authNote role=status>'+esc(note)+'</p>'+(!isRecovery?'<div class=two><button class=plain id=authOther>'+ (isNew||isReset?'Back to sign in':'Create account')+'</button><button class=plain id=authReset>Forgot password?</button></div>':'')+'</section>'
 if(!isRecovery){$('#authOther').onclick=()=>authPage(isNew||isReset?'login':'signup');$('#authReset').onclick=()=>authPage('reset')}
 $('#authForm').onsubmit=async e=>{
 e.preventDefault();if(authBusy)return;authBusy=true
 const f=e.target,b=f.querySelector('button'),v=Object.fromEntries(new FormData(f));b.disabled=true;$('#authNote').textContent='Please wait…'
 try{
 let res
 if(isRecovery){res=await client.auth.updateUser({password:v.password});if(res.error)throw res.error;recovering=false;await client.auth.signOut({scope:'local'});authPage('login','Password updated. Sign in with your new password.');return}
 if(isReset){res=await client.auth.resetPasswordForEmail(v.email,{redirectTo:location.origin+'/'});if(res.error)throw res.error;authPage('login','If an account exists, check your email for the reset link.');return}
 if(isNew){res=await client.auth.signUp({email:v.email,password:v.password,options:{emailRedirectTo:location.origin+'/'}});if(res.error)throw res.error;if(!res.data.session){authPage('login','Check your inbox and verify your email, then sign in.');return}}
 else {res=await client.auth.signInWithPassword({email:v.email,password:v.password});if(res.error)throw res.error}
 gateMode='';syncButton.hidden=false;main.innerHTML='<p style="margin:40px auto">Loading your private wallet…</p>';await sync()
 }catch(err){if($('#authNote'))$('#authNote').textContent=err.message||'Could not sign in. Try again.'}
 finally{authBusy=false;b.disabled=false}
 }
}
async function signOut(){
 if(busy){msg('Please wait for syncing to finish.');return}
 if(!equal(base,db)&&!confirm('There are unsynced changes on this device. Sign out anyway? Back up your records first if needed.'))return
 snapshot();const {error}=await client.auth.signOut({scope:'local'})
 if(error){msg('Could not sign out. Try again.');return}
 authPage('login','Signed out.')
}
function failPage(){if(gateMode==='error')return;gateMode='error';syncButton.hidden=false;$('nav').innerHTML='';$('.bell').hidden=true;main.innerHTML='<section class=auth-card><h1>Could not connect</h1><p>Wallet Vault could not load your records. Your existing data has not been replaced.</p><button class=primary onclick="location.reload()">Try again</button><button class=plain onclick="signOut()">Sign out</button></section>'}
async function api(user,body){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000)
 try{
 if(!body){
 const {data,error}=await client.from('wallets').select('revision,payload').eq('owner',user.id).maybeSingle().abortSignal(ctrl.signal)
 if(error)throw Error(error.code==='PGRST301'?'401':error.message)
 return {owner:user.id,email:user.email||'your account',rev:data?.revision||0,data:data?.payload||null}
 }
 if(body.owner!==user.id||!valid(body.data))throw Error('Invalid wallet')
 let q=body.rev===0?
 client.from('wallets').insert({owner:user.id,revision:1,payload:body.data}).select('revision'):
 client.from('wallets').update({revision:body.rev+1,payload:body.data}).eq('owner',user.id).eq('revision',body.rev).select('revision')
 const {data,error}=await q.abortSignal(ctrl.signal)
 if(error){if(error.code==='23505')throw Error('409');throw Error(error.message)}
 if(!data?.length)throw Error('409')
 return {rev:data[0].revision}
 }finally{clearTimeout(timer)}
}
function resolveConflict(remote){
 if(dlg.open)return
 remote={...remote,data:remote.data||fresh()}
 blocked=true;status('Review changes')
 modal('Choose a wallet copy','<p>Both devices changed the same records. Compare the totals before choosing. Back up either version to avoid losing records.</p><button type="button" id="copyLocal">Download local backup</button><button type="button" id="copyCloud">Download cloud backup</button><button type="button" id="localChoice">Use this device · '+db.t.length+' entries · '+money(sum(db.t))+'</button><button type="button" id="remoteChoice">Use cloud · '+remote.data.t.length+' entries · '+money(sum(remote.data.t))+'</button>')
 $('#copyLocal').onclick=()=>downloadFile(false)
 $('#copyCloud').onclick=()=>{let tmp=db;try{db=remote.data;downloadFile(false)}finally{db=tmp}}
 function pick(local){if(!confirm('Apply this copy across devices?'))return;try{localStorage.setItem(cacheKey+'-conflict',JSON.stringify({local:db,cloud:remote.data}))}catch{}base=copy(remote.data);rev=remote.rev;if(!local)db=copy(base);blocked=false;save()}
 $('#remoteChoice').onclick=()=>pick(false);$('#localChoice').onclick=()=>pick(true)
 dlg.onclose=()=>{blocked=false;dlg.onclose=null}
}
function init(r){
 owner=r.owner;account=r.email;cacheKey=key+'-supabase-'+owner
 const cached=readStored(cacheKey),usable=cached&&valid(cached.base)&&valid(cached.data)&&Number.isSafeInteger(cached.rev)&&cached.rev>=-1
 base=usable?cached.base:r.data||fresh();rev=usable?cached.rev:r.rev;db=usable?cached.data:copy(base)
 const old=readStored(key)
 if(!usable&&old&&valid(old)&&!equal(old,fresh())&&!equal(old,db)){
 const ok=confirm('Import this device’s '+old.t.length+' transaction(s) and goals into '+account+'? Only continue if these are your records. An original backup will be kept.')
 if(ok){
 try{localStorage.setItem(cacheKey+'-original',JSON.stringify(old))}catch{}
 let merged
 try{merged=combine(fresh(),old,base)}catch{merged=null}
 if(merged&&base.t.length&&old.t.length&&!equal(merged,base)&&!confirm('Merged history would contain '+merged.t.length+' transactions with balance '+money(sum(merged.t))+'. Check for duplicate entries. Merge?'))merged=null
 if(merged)db=merged
 else{base=fresh();rev=-1;db=old;ready=true;gateMode='';syncButton.hidden=false;$('.bell').hidden=false;snapshot();render();resolveConflict(r);return}
 }
 }
 ready=true;gateMode='';syncButton.hidden=false;$('.bell').hidden=false;snapshot();render()
}
async function sync(){
 if(blocked||document.hidden||recovering)return
 if(busy){again=true;return}
 busy=true
 try{
 const {data:sessionData,error:sessionError}=await client.auth.getSession()
 if(sessionError)throw Error(sessionError.message)
 const user=sessionData?.session?.user
 if(!user){if(!authBusy&&(!gateMode||ready||gateMode==='error'))authPage('login');return}
 if(owner&&owner!==user.id){location.reload();return}
 const r=await api(user)
 if(!r.owner||!Number.isSafeInteger(r.rev)||r.data&&!valid(r.data))throw Error('Invalid cloud response')
 if(!ready)init(r)
 if(blocked)return
 if(r.rev!==rev){
 if(dlg.open){status('Update pending');return}
 let merged
 try{if(rev<0)throw Error();merged=combine(base,db,r.data||fresh())}catch{resolveConflict(r);return}
 base=copy(r.data||fresh());rev=r.rev;db=merged;snapshot();render()
 }
 if(!equal(db,base)){
 const sent=copy(db),n=seq
 const reply=await api(user,{owner,rev,data:sent})
 base=sent;rev=reply.rev;snapshot();if(n!==seq)again=true
 }
 status(again?'Saving…':storageFailed?'Synced · Cache full':'Synced ✓')
 if(!dlg.open)reminder()
 }catch(e){
 if(e.message==='401'){authPage('login','Your session expired. Sign in again.')}
 else if(e.message==='409'){again=true;status('Checking changes…')}
 else if(!ready){status('Retry');failPage()}
 else status(equal(base,db)?'Offline · Retry':'Unsynced · Retry')
 }finally{busy=false;if(again){again=false;setTimeout(sync,350)}}
}
syncButton.onclick=()=>{if(ready||gateMode==='error'){status('Checking…');sync()}else if(!gateMode)sync()}
client.auth.onAuthStateChange((event,session)=>{
 if(event==='PASSWORD_RECOVERY'){recovering=true;setTimeout(()=>authPage('recovery'),0);return}
 if(event==='SIGNED_OUT'){if(!recovering&&!authBusy)setTimeout(()=>authPage('login'),0);return}
 if(event==='SIGNED_IN'&&session?.user&&!authBusy&&!recovering){setTimeout(sync,0)}
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
window.addEventListener('online',sync);window.addEventListener('focus',sync)
setInterval(()=>{if(ready||gateMode==='error')sync()},7000)
