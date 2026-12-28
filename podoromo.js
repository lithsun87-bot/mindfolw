const MIN={focus:25,short:5,long:15};
const NAME={focus:'โฟกัส',short:'พักสั้น',long:'พักยาว'};
const $=id=>document.getElementById(id);
const today=new Date().toLocaleDateString('sv');
let saved={};
try{saved=JSON.parse(localStorage.getItem('pomodoro'))||{}}catch(e){}
let count=saved.date===today?saved.count:0;
let mode='focus',left=MIN.focus*60,end=0,timer=null,audio=null;
$('task').value=saved.task||'';

function save(){try{localStorage.setItem('pomodoro',JSON.stringify({date:today,count,task:$('task').value}))}catch(e){}}
function draw(){
  const t=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
  $('time').textContent=t;
  $('arc').style.strokeDashoffset=100-left/(MIN[mode]*60)*100;
  $('arc').style.opacity=left?1:0;
  $('count').textContent=count;
  $('mins').textContent=count*MIN.focus;
  $('start').textContent=timer?'หยุดชั่วคราว':'เริ่ม';
  document.title=t+' | Pomodoro';
}
function stop(){clearInterval(timer);timer=null}
function setMode(m,msg){stop();mode=m;left=MIN[m]*60;$('state').textContent=msg||NAME[mode]+' พร้อมเริ่ม';draw()}
function beep(){
  if(!audio)return;
  const o=audio.createOscillator();o.connect(audio.destination);o.frequency.value=880;
  o.start();o.stop(audio.currentTime+.6);
}
function next(done){
  if(mode!=='focus')return setMode('focus',done?'หมดเวลาพัก':'');
  if(done){count++;save()}
  setMode(done&&count%4===0?'long':'short',done?'ครบรอบแล้ว ได้เวลาพัก':'');
}
function tick(){
  left=Math.max(0,Math.round((end-Date.now())/1000));
  if(left===0){beep();next(true)}else draw();
}
$('start').onclick=()=>{
  if(timer){tick();stop();$('state').textContent='หยุดอยู่'}
  else{
    try{audio=audio||new AudioContext();audio.resume()}catch(e){}
    end=Date.now()+left*1000;timer=setInterval(tick,250);
    $('state').textContent='กำลัง'+NAME[mode];
  }
  draw();
};
$('reset').onclick=()=>setMode(mode);
$('skip').onclick=()=>next(false);
$('task').oninput=save;
draw();