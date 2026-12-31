const $=s=>document.querySelector(s),by=id=>$('#'+id)
for(let i=0;i<42;i++){
 let y=6*i,el=document.createElementNS('http://www.w3.org/2000/svg','path')
 el.setAttribute('d',`M-20 ${130+y} C210 ${158-y*.3} 240 ${530-y*.2} 650 ${395+y} S1190 ${-80+2*y} 1470 ${70+y} L1470 800H-20Z`)
 el.setAttribute('fill','#48b69a05');el.setAttribute('stroke','#268d792a');by('waves').append(el)
}
let pages=[],index=0,unit='Page',busy=false
const fail=message=>{throw new Error(message)}
function split(text){
 const lines=text.replace(/\r\n?/g,'\n').split('\n'),parts=[];let part=''
 for(let l of lines){if(part.length+l.length>2300&&part.trim()){parts.push(part);part=''}part+=l+'\n'}
 if(part.trim())parts.push(part)
 return parts
}
async function extract(file){
 let ext=file.name.split('.').pop().toLowerCase()
 if(!file.size||file.size>10000000)fail('Choose a non-empty file up to 10 MB.')
 let buf=await file.arrayBuffer()
 if(ext==='pdf'){
 const pdf=await import('./pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',location.href).href
 const doc=await pdf.getDocument({data:buf,isEvalSupported:false,disableFontFace:true,useSystemFonts:true}).promise
 try{if(doc.numPages>150)fail('Use a PDF of up to 150 pages.')
 let result=[]
 for(let i=1;i<=doc.numPages;i++){let page=await doc.getPage(i),c=await page.getTextContent(),y
 let a=c.items.map(t=>{let line=y!=null&&Math.abs(y-t.transform[5])>3;y=t.transform[5];return (line?'\n':' ')+t.str}).join('').trim();result.push(a);page.cleanup()}
 return result}finally{await doc.destroy()}
 }
 if(ext==='docx'){
 const zip=await JSZip.loadAsync(buf),entry=zip.file('word/document.xml')
 if(!entry)fail('This file is not a readable DOCX.')
 const xml=await new Promise((resolve,reject)=>{let str='',stream=entry.internalStream('string');stream.on('data',chunk=>{str+=chunk;if(str.length>16000000){stream.pause();reject(Error('Document too complex.'))}}).on('error',reject).on('end',()=>resolve(str)).resume()})
 if(/<!DOCTYPE/i.test(xml))fail('Unsupported document markup.')
 const dom=new DOMParser().parseFromString(xml,'application/xml')
 return split([...dom.getElementsByTagNameNS('*','p')].map(e=>e.textContent).join('\n'))
 }
 if(!['txt','csv'].includes(ext))fail('Choose a PDF, DOCX, CSV or TXT file.')
 const plain=new TextDecoder().decode(buf)
 if(plain.includes('\0'))fail('Please use a UTF-8 text file.')
 return split(plain)
}
function view(i,phrase=''){
 index=i;by('loc').textContent='Source · '+unit+' '+(i+1)
 by('prev').disabled=!i;by('next').disabled=i===pages.length-1
 by('count').textContent=(i+1)+' of '+pages.length
 let pre=by('source'),t=pages[i],pos=phrase?t.indexOf(phrase):-1
 pre.textContent=t||'No readable text on this page.'
 if(pos>=0){let m=document.createElement('mark');m.textContent=phrase;pre.replaceChildren(t.slice(0,pos),m,t.slice(pos+phrase.length));pre.scrollTop=m.getBoundingClientRect().top-pre.getBoundingClientRect().top+pre.scrollTop-40}else pre.scrollTop=0
}
function search(q=''){
 const results=by('results');results.replaceChildren()
 const terms=[...new Set(q.toLowerCase().match(/[\p{L}\d]+/gu)||[])].filter(t=>!['how','the','what','much','a','is','in','was','of','for','were','and','did','does','are','to','show','me','this','company'].includes(t))
 const synonyms={sales:'revenue',revenue:'sales',earnings:'profit',income:'profit',profit:'income',debt:'borrowings',capex:'capital expenditures'}
 const matches=[]
 pages.forEach((page,i)=>{for(const raw of page.split(/\n|(?<=[.!?])\s+(?=[A-Z])/)){
 const line=raw.trim(),lower=line.toLowerCase()
 if(!line)continue
 const score=q?terms.reduce((n,t)=>n+(lower.includes(t)?3:Object.hasOwn(synonyms,t)&&lower.includes(synonyms[t])?2:0),0):(/\d/.test(line)?1+3*Number(/profit|income|revenue|sales|assets|liabilit|margin|cash|interest|debt|expenses|total|earnings/i.test(line)):0)
 if(score)matches.push({line,i,score})
 }})
 const title=document.createElement('h3');title.textContent=q?'Matching passages':'Financial highlights';results.append(title)
 if(!matches.length){results.append(q?'No matching passage. Try a shorter term.':'No figures found. Search for a phrase above.');return}
 for(const {line,i} of matches.sort((a,b)=>b.score-a.score).slice(0,15)){
 const btn=document.createElement('button'),label=document.createElement('strong');btn.className='hit';label.textContent=unit+' '+(i+1)
 btn.append(label,line.length>340?line.slice(0,340)+'…':line)
 btn.onclick=()=>{view(i,line);if(innerWidth<760)by('loc').scrollIntoView({block:'start'})};results.append(btn)}
 results.scrollTop=0
}
async function load(file){
 if(!file||busy)return
 busy=true;by('notice').textContent='Reading document…';by('browse').disabled=true
 try{
 const data=await extract(file)
 if(!data.some(t=>t.trim()))fail('No readable text. Run OCR on scanned pages first.')
 if(data.reduce((n,t)=>n+t.length,0)>2000000)fail('Please choose a shorter document.')
 pages=data;unit=/\.pdf$/i.test(file.name)?'Page':'Section'
 by('name').textContent=file.name;by('meta').textContent=pages.length+' '+unit.toLowerCase()+(pages.length===1?'':'s')+' · Local search · Select a passage to see its source'
 by('welcome').hidden=true;by('workspace').hidden=false;view(0);search();by('notice').textContent='';scrollTo(0,0)
 }catch(e){by('notice').textContent=e.name==='PasswordException'?'Unlock your PDF before uploading.':/^(Use a |Choose |No readable|Please |Document too)/.test(e.message)?e.message:'Could not read this file. Try an unlocked, text-based document.'}
 finally{busy=false;by('browse').disabled=false;by('file').value=''}
}
by('browse').onclick=()=>by('file').click()
by('file').onchange=e=>load(e.target.files[0])
for(const event of ['dragover','drop'])window.addEventListener(event,e=>e.preventDefault())
by('zone').ondragover=e=>by('zone').classList.add('drag')
by('zone').ondragleave=()=>by('zone').classList.remove('drag')
by('zone').ondrop=e=>{by('zone').classList.remove('drag');if(e.dataTransfer.files.length===1)load(e.dataTransfer.files[0]);else by('notice').textContent='Choose one file at a time.'}
by('demo').onclick=()=>load(new File(['Cedar Vale Grid Systems • Fictional annual review\nFY2025 financial highlights (USD millions)\n\nRevenue: $1,360 million\nOperating profit: $204 million\nOperating margin: 15%\nCash from operations: $185 million\nCapital expenditures: $65 million\nFree cash flow: $120 million\n\nFree cash flow equals cash from operations less capital expenditures.'], 'Cedar Vale — Sample report.txt'))
by('privacy').onclick=()=>$('dialog').showModal();by('ok').onclick=()=>$('dialog').close()
by('remove').onclick=()=>{pages=[];by('results').replaceChildren();for(let id of ['source','name','meta'])by(id).textContent='';$('form').reset();by('workspace').hidden=true;by('welcome').hidden=false;by('browse').focus()}
$('form').onsubmit=e=>{e.preventDefault();search($('form input').value.trim())}
by('prev').onclick=()=>view(index-1);by('next').onclick=()=>view(index+1)
