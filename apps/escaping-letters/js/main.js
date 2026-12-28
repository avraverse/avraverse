import{createLevel,canEscape,tap,hint,score,levelFor,SOUNDS}from'./core.js';
const $=id=>document.getElementById(id);let n=+localStorage.getItem('el-level')||0,stars=+localStorage.getItem('el-stars')||0,state,hintStep=0;
$('nick').value=localStorage.getItem('el-nick')||'';$('animal').value=localStorage.getItem('el-animal')||'🦊';
function speak(t){speechSynthesis?.speak(new SpeechSynthesisUtterance(t))}
function start(){const[word,pic]=levelFor(n);state=createLevel(word,n+1);state.picture=pic;hintStep=0;render()}
function render(msg=''){ $('avatar').textContent=$('animal').value;$('level').textContent='Nivel '+(n+1);$('stars').textContent='⭐ '+stars;$('picture').textContent=state.picture;$('slots').textContent=[...state.word].map((c,i)=>i<state.next?c:'_').join(' ');$('msg').textContent=msg;
$('board').innerHTML='';state.pieces.forEach(p=>{const b=document.createElement('button');b.className='piece'+(canEscape(state,p.id)?'':' blocked');b.innerHTML=`<small>${p.animal}</small>${p.letter} ${{up:'↑',down:'↓',left:'←',right:'→'}[p.dir]}`;b.onclick=()=>{speak(SOUNDS[p.letter]||p.letter);const r=tap(state,p.id);state=r.state;if(!r.ok)render(r.reason==='blocked'?'Ese camino está bloqueado. Piensa el orden.':'Esa letra va después. Sin prisa.');else if(state.done){const s=score(state);stars+=s;localStorage.setItem('el-stars',stars);$('ovPic').textContent=state.picture;$('ovText').textContent=`¡${state.word}! ${'⭐'.repeat(s)}`; $('overlay').hidden=false;render()}else render('¡Bien! ¿Cuál sigue?')};$('board').append(b)})}
$('speak').onclick=()=>speak(state.word.toLowerCase());
$('hint').onclick=()=>{const h=hint(state,hintStep++);state.hints++;render(h.message+': '+h.letter+' ('+h.sound+')');speak(h.sound);document.querySelectorAll('.piece').forEach((el,i)=>el.classList.toggle('hint',state.pieces[i]?.id===h.pieceId))};
$('restart').onclick=start;$('next').onclick=()=>{$('overlay').hidden=true;n++;localStorage.setItem('el-level',n);start()};
$('nick').onchange=e=>localStorage.setItem('el-nick',e.target.value);$('animal').onchange=e=>{localStorage.setItem('el-animal',e.target.value);render()};
$('parent').onclick=()=>{const pin=localStorage.getItem('el-pin');if(!pin){const p=prompt('Crea PIN de padres (4 dígitos)');if(/^\d{4}$/.test(p||''))localStorage.setItem('el-pin',p)}else if(prompt('PIN de padres')===pin)alert(`Nivel ${n+1}\nEstrellas privadas ${stars}\nSin anuncios ni ranking público.`);else alert('PIN no válido')};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');start();
