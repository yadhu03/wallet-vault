import fs from 'node:fs'
import { build } from 'esbuild'
const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_PUBLISHABLE_KEY
if(!url||!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url)||!key?.startsWith('sb_publishable_')) throw Error('Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for this deployment.')
fs.mkdirSync('dist',{recursive:true})
await build({entryPoints:['sdk-entry.js'],bundle:true,minify:true,format:'iife',target:'es2020',outfile:'dist/sdk.js',legalComments:'eof'})
const config=JSON.stringify({url,key}).replaceAll('<','\\u003c')
const html=fs.readFileSync('index.html','utf8').replace('/*SYNC*/',()=>fs.readFileSync('sync.js','utf8')).replace('<script>','<script src="/sdk.js"></script><script>\nwindow.walletConfig='+config+';\n')
new Function(html.split('<script>')[1].split('</script>')[0])
fs.writeFileSync('dist/index.html',html)
for(const file of ['helmet-matte-black.webp','icon.png','touch.png','app.webmanifest'])fs.copyFileSync(file,'dist/'+file)
fs.cpSync('bikes','dist/bikes',{recursive:true})
