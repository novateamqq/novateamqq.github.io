(function(){
'use strict';
var KEY='nova_expedition_001_complete';
var gate=document.getElementById('gate');
var intro=document.getElementById('intro');
var challenge=document.getElementById('challenge');
var finale=document.getElementById('finale');
var data=[
 {law:'01 · ГІДНІСТЬ І ПОВАГА',title:'Коли хтось помиляється',scenario:'Учасник припустився помилки й через це затримав спільну справу. Інші починають кепкувати з нього. Що найкраще відповідає Кодексу?',choices:['Підтримати людину, спокійно пояснити помилку й допомогти виправити її.','Публічно присоромити, щоб інші не повторювали помилку.','Промовчати: це не твоя справа.'],correct:0,why:'Гідність людини не залежить від її статусу чи помилки. Повага проявляється саме у складних ситуаціях.'},
 {law:'02 · ЄДНІСТЬ І ВЗАЄМОДОПОМОГА',title:'Коли команда розділилася',scenario:'Двоє учасників не погоджуються щодо спільного завдання. Через суперечку робота зупинилася. Який крок допоможе NOVA рухатися далі?',choices:['Обрати сторону найвпливовішого учасника.','Вислухати обох, знайти спільну мету й домовитися про наступні кроки.','Залишити все як є — нехай конфлікт вирішиться сам.'],correct:1,why:'Єдність не означає однаковість. Вона народжується з поваги, діалогу та спільної мети.'},
 {law:'03 · ЧЕСНІСТЬ І ВІДПОВІДАЛЬНІСТЬ',title:'Коли ніхто не бачить',scenario:'Ти помітив, що у спільному звіті є твоя помилка. Якщо її не виправити, ніхто, можливо, не дізнається. Як діяти?',choices:['Виправити запис і чесно повідомити про помилку.','Залишити все без змін, якщо ніхто не помітив.','Перекласти відповідальність на іншого.'],correct:0,why:'Довіра створюється вчинками. Відповідальність починається з готовності визнавати власні помилки.'},
 {law:'04 · РАНГИ, ДОСЯГНЕННЯ ТА РОЗВИТОК',title:'Коли ранг стає приводом',scenario:'Учасник із високим рангом вимагає, щоб його думка завжди була важливішою. Що потрібно пам’ятати?',choices:['Високий ранг дає право вирішувати за інших.','Досягнення заслуговують на визнання, але не роблять людину вищою за інших.','Треба погоджуватися, щоб не зіпсувати стосунки.'],correct:1,why:'Ранг — це визнання та відповідальність, а не перевага над людьми.'},
 {law:'05 · ІГРОВІ ВНЕСКИ ТА СПІЛЬНИЙ РОЗВИТОК',title:'Коли хтось відмовився',scenario:'Учасник не хоче долучатися до добровільного ігрового внеску. Як має відреагувати команда?',choices:['Обмежити його участь у спільних активностях.','Нагадати, що внески добровільні, і поважати його рішення без тиску.','Публічно вимагати пояснень.'],correct:1,why:'Усі внески в NOVA — виключно ігрові та добровільні. Відмова не може бути причиною тиску чи покарання.'},
 {law:'06 · ІВЕНТИ, КВЕСТИ ТА ЗМАГАННЯ',title:'Коли важлива перемога',scenario:'Під час змагання команда програла. Один з учасників починає принижувати суперників. Що відповідає принципам NOVA?',choices:['Зупинити приниження, зберегти повагу до суперників і прийняти результат.','Підтримати образи, адже команда має захищати своїх.','Вимагати переграти результат будь-яким способом.'],correct:0,why:'Перемога має об’єднувати, а не ставати приводом для приниження інших. Чесність важлива і під час поразки.'},
 {law:'07 · ПОДАРУНКИ ТА ВИНАГОРОДИ',title:'Коли подарунок не отримали',scenario:'Один учасник отримав подарунок, інший — ні. Той, хто залишився без подарунка, почувається менш важливим. Що варто пояснити?',choices:['Подарунки визначають місце людини в команді.','Подарунок — добровільний знак уваги, а не мірило поваги чи значущості.','Треба вимагати однакових подарунків від усіх.'],correct:1,why:'Подарунок — це знак уваги, а не спосіб заслужити повагу. Людська цінність не вимірюється винагородами.'},
 {law:'08 · БЕЗПЕКА ТА ЗАХИСТ СПІЛЬНОТИ',title:'Коли хтось повідомив про небезпеку',scenario:'Учасник повідомив про погрози й просить не поширювати його особисті дані. Як правильно діяти?',choices:['Поширити історію в загальному чаті, щоб усі знали.','Знехтувати зверненням, якщо немає публічних доказів.','Зберегти приватність, серйозно поставитися до повідомлення й передати його відповідальним людям.'],correct:2,why:'Безпека та гідність — спільна відповідальність. Звернення потрібно розглядати конфіденційно, без помсти чи розголошення приватних даних.'},
 {law:'09 · ІНІЦІАТИВА ТА ТВОРЧІСТЬ',title:'Коли з’явилася нова ідея',scenario:'Учасник запропонував незвичну ідею, яка може покращити NOVA, але вона ще не ідеальна. Яка реакція найкраща?',choices:['Висміяти ідею, щоб не витрачати час.','Вислухати, обговорити й допомогти розвинути її — або конструктивно пояснити зауваження.','Забрати ідею собі й не згадувати автора.'],correct:1,why:'Ініціатива вітається, але не є обов’язком. Кожна ідея має право бути почутою, а авторство — поважатися.'},
 {law:'10 · СПРАВЕДЛИВІСТЬ І ВЗАЄМНІСТЬ',title:'Коли порушення вчинив керівник',scenario:'Надійшло підтверджене повідомлення про серйозне порушення з боку людини з керівництва. Яким має бути підхід?',choices:['Не розглядати його, бо керівництво не може помилятися.','Публічно засудити людину до перевірки фактів.','Розглянути факти неупереджено, вислухати сторони й застосувати однакові принципи до всіх.'],correct:2,why:'Кодекс однаковий для всіх. Жоден ранг чи посада не звільняють від відповідальності, а звинувачення мають перевірятися справедливо.'}
];
var index=0;
var answered=false;
function show(el){el.hidden=false;el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}
function render(){
 var q=data[index];answered=false;
 document.getElementById('progress-label').textContent='ФРАГМЕНТ '+String(index+1).padStart(2,'0')+' / 10';
 document.getElementById('progress-count').textContent=Math.round(index/10*100)+'%';
 document.getElementById('progress-fill').style.width=(index/10*100)+'%';
 document.getElementById('law-label').textContent=q.law;
 document.getElementById('question-title').textContent=q.title;
 document.getElementById('scenario').textContent=q.scenario;
 document.getElementById('feedback').hidden=true;
 document.getElementById('next').hidden=true;
 var host=document.getElementById('choices');host.textContent='';
 q.choices.forEach(function(label,i){
   var b=document.createElement('button');b.type='button';b.className='choice';b.textContent=String.fromCharCode(65+i)+'. '+label;
   b.addEventListener('click',function(){
     if(answered)return;answered=true;
     Array.prototype.forEach.call(host.children,function(x){x.disabled=true;});
     var feedback=document.getElementById('feedback');feedback.hidden=false;
     if(i===q.correct){b.classList.add('correct');feedback.textContent='Фрагмент відновлено. '+q.why;}
     else{host.children[q.correct].classList.add('correct');feedback.textContent='Цей вибір не відповідає принципу. Правильний напрям: '+q.choices[q.correct]+'. '+q.why;}
     document.getElementById('next').hidden=false;
     document.getElementById('next').textContent=index===9?'ЗАВЕРШИТИ ВІДНОВЛЕННЯ ✦':'НАСТУПНИЙ ФРАГМЕНТ →';
     document.getElementById('progress-count').textContent=Math.round((index+1)/10*100)+'%';
     document.getElementById('progress-fill').style.width=((index+1)/10*100)+'%';
   });
   host.appendChild(b);
 });
}
document.getElementById('start').addEventListener('click',function(){show(challenge);render();});
document.getElementById('next').addEventListener('click',function(){
 if(index<9){index++;render();return;}
 challenge.hidden=true;show(finale);
});
try{
 var fragments=['home','map','spark'].every(function(k){return !!localStorage.getItem('nova_memory_fragment_'+k);});
 if(localStorage.getItem(KEY)==='true' && fragments){gate.hidden=true;show(intro);}
}catch(e){gate.hidden=false;}
})();