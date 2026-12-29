(function(){
'use strict';
var missions=[
{title:'Гідність і повага',scene:'У спільному чаті учасник припускається помилки. Інші починають кепкувати з нього. Ти бачиш це й розумієш, що жарт уже перетворився на приниження.',question:'Як ти вчиниш?',law:'Повага не залежить від статусу, досвіду чи помилки. Гідність кожної людини однаково важлива.',choices:[
{label:'Підтримати насмішки, щоб не стати наступною мішенню.',feedback:'Мовчазна або активна підтримка приниження робить його нормою. Людина залишається сам на сам із тиском, а довіра в спільноті слабшає.'},
{label:'Спокійно зупинити образи й підтримати того, кого принижують.',feedback:'Це допомагає зупинити шкоду, не створюючи нового приниження. Якщо ситуація не припиняється, варто повідомити відповідальних.'},
{label:'Публічно принизити тих, хто насміхається.',feedback:'Бажання захистити людину зрозуміле, але відповідь приниженням створює ще одне порушення. Краще чітко зупинити поведінку й звернутися по допомогу.'}]},
{title:'Єдність і взаємодопомога',scene:'Команда готується до спільної події. Один учасник не встигає виконати свою частину й просить поради. Дехто пропонує просто виключити його з команди.',question:'Яке рішення допоможе зберегти команду?',law:'Єдність — це не вимога робити все замість інших. Це готовність підтримати, домовитися й дати людині можливість долучитися.',choices:[
{label:'Висміяти учасника за те, що він не впорався.',feedback:'Насмішки не розв’язують проблему й відштовхують людину. Команда втрачає шанс домовитися та допомогти.'},
{label:'З’ясувати, яка допомога потрібна, перерозподілити завдання за згодою команди.',feedback:'Це конструктивний шлях: команда шукає рішення разом і водночас зберігає відповідальність кожного.'},
{label:'Зробити всю роботу за нього, нічого не обговорюючи.',feedback:'Допомога важлива, але без домовленості вона може перетворитися на несправедливе навантаження для інших. Краще узгодити, хто і чим може допомогти.'}]},
{title:'Чесність і відповідальність',scene:'Після змагання ти помічаєш, що результат у таблиці випадково записаний на твою користь, хоча переміг інший учасник. Ніхто цього ще не помітив.',question:'Що буде чесним кроком?',law:'Довіра створюється вчинками. Визнати помилку й допомогти її виправити — це відповідальність, а не слабкість.',choices:[
{label:'Нічого не казати: помилку ж ніхто не помітив.',feedback:'Несправедливий результат залишиться, а довіра залежатиме від випадковості. Чесність має значення і тоді, коли ніхто не перевіряє.'},
{label:'Повідомити відповідального й допомогти виправити результат.',feedback:'Так ти захищаєш чесність змагання та показуєш, що результат важливіший за особисту вигоду.'},
{label:'Самостійно змінити таблицю без пояснень.',feedback:'Виправити помилку правильно, але таємна зміна може породити нові непорозуміння. Краще повідомити відповідального й діяти прозоро.'}]},
{title:'Ранги, досягнення та розвиток',scene:'Учасник із високим рангом вимагає, щоб інші завжди погоджувалися з ним, бо він «заслужив більше».',question:'Як варто розуміти ранг у NOVA?',law:'Ранг визнає шлях і досягнення, але не робить людину важливішою за інших і не дає права тиснути.',choices:[
{label:'Погоджуватися з ним: високий ранг означає, що він завжди правий.',feedback:'Ранг не гарантує безпомилковості. Якщо перетворити його на владу над думками інших, зникає рівність і взаємна повага.'},
{label:'Пояснити, що ранг — це визнання та відповідальність, а не перевага.',feedback:'Саме так: досягнення можна поважати, але кожна людина має право бути почутою.'},
{label:'Ігнорувати всі його досягнення через таку поведінку.',feedback:'Неправильна поведінка потребує реакції, але це не означає, що треба знецінювати всі попередні досягнення. Варто розділяти ранг і конкретний вчинок.'}]},
{title:'Ігрові внески та спільний розвиток',scene:'Під час підготовки до спільної ігрової мети частина учасників долучається до добровільного ігрового внеску, а частина — ні. Хтось пропонує не допускати тих, хто відмовився.',question:'Яке правило тут найважливіше?',law:'Ігрові внески добровільні. Відмова не може бути причиною тиску, покарання, приниження чи гіршого ставлення.',choices:[
{label:'Погодитися: хто не долучився, той не заслуговує на повагу.',feedback:'Це перетворює добровільність на примус і суперечить Кодексу. Людська гідність не залежить від внеску.'},
{label:'Поважати обидва рішення й не пов’язувати внесок зі статусом чи ставленням.',feedback:'Так зберігається справжня добровільність. Кожен сам вирішує, чи долучатися, і залишається рівноправним учасником.'},
{label:'Публічно перелічити тих, хто не долучився, щоб їм стало соромно.',feedback:'Публічний сором — це тиск. Він суперечить добровільності й принципу поваги.'}]},
{title:'Івенти, квести та змагання',scene:'Під час командного змагання суперники припускаються помилки. Твоя команда може скористатися нею, порушивши правила, і майже гарантовано перемогти.',question:'Що важливіше за швидку перемогу?',law:'Змагання мають бути чесними. Перемога не виправдовує порушення правил і приниження суперників.',choices:[
{label:'Скористатися порушенням: головне — перемогти.',feedback:'Така перемога руйнує довіру до результату. Досягнення має цінність, коли воно здобуте чесно.'},
{label:'Дотриматися правил, навіть якщо це зменшує шанси на перемогу.',feedback:'Це показує повагу до суперників і до самої гри. Чесна участь важливіша за результат будь-якою ціною.'},
{label:'Після гри принизити суперників за їхню помилку.',feedback:'Помилка суперника не дає права на приниження. Повага має діяти і під час змагання, і після нього.'}]},
{title:'Подарунки та винагороди',scene:'Учасник зробив комусь подарунок у грі, а згодом вимагає за це особливого рангу та привілеїв. Він ображається, коли отримує відмову.',question:'Як правильно ставитися до подарунків?',law:'Подарунок — добровільний знак уваги, а не плата за повагу, ранг чи особливе ставлення.',choices:[
{label:'Надати привілей, щоб не образити дарувальника.',feedback:'Це перетворює подарунок на інструмент впливу й створює нерівність між учасниками.'},
{label:'Подякувати за подарунок, але пояснити, що рішення про ранг ухвалюється за спільними критеріями.',feedback:'Це чесно: вдячність не знецінює подарунок, а спільні правила залишаються однаковими для всіх.'},
{label:'Відмовлятися від будь-яких подарунків і засуджувати тих, хто їх дарує.',feedback:'Кодекс не забороняє добровільні подарунки. Він забороняє вимагати за них привілеї чи особливе ставлення.'}]},
{title:'Безпека та захист спільноти',scene:'У приватному листуванні учаснику погрожують оприлюднити його особисті дані. Його просять нікому не розповідати про це.',question:'Що має бути на першому місці?',law:'Приватність, особисті межі та безпека важливіші за гру. Про загрози потрібно повідомляти відповідальним і за потреби довіреним людям.',choices:[
{label:'Мовчати, бо тебе попросили не втручатися.',feedback:'Мовчання може залишити людину без захисту. Загрозу не потрібно приховувати — важливо звернутися до відповідальних і довіреної людини.'},
{label:'Поширити особисті дані кривдника у відповідь.',feedback:'Відповідне порушення приватності створить нову небезпеку. Збережи докази й передай їх відповідальним, не поширюючи приватні дані.'},
{label:'Зберегти докази, не поширювати приватне й повідомити керівництво та довірену людину.',feedback:'Це захищає постраждалого й допомагає відповідально розібратися. Якщо є безпосередня небезпека, слід звернутися по допомогу до відповідних служб або людей, яким довіряєш.'}]},
{title:'Ініціатива та творчість',scene:'Учасник пропонує нову ідею для NOVA. Вона незвична, і не всім одразу подобається. Хтось пропонує навіть не розглядати її.',question:'Яка реакція відповідає Кодексу?',law:'Ініціатива вітається, кожна конструктивна пропозиція має можливість бути почутою. Участь у творчості не є примусом.',choices:[
{label:'Відкинути ідею лише тому, що вона незвична.',feedback:'Незвичність не робить ідею поганою. Відмова без розгляду закриває можливості для розвитку.'},
{label:'Вислухати, обговорити сильні й слабкі сторони та вирішити, чи варто спробувати.',feedback:'Це створює простір для творчості й водночас дозволяє оцінювати пропозиції відповідально.'},
{label:'Змусити всіх підтримати ідею, щоб показати єдність.',feedback:'Єдність не означає однакових думок. Люди мають право не погоджуватися й обговорювати рішення з повагою.'}]},
{title:'Справедливість і взаємність',scene:'Надходить скарга на порушення з боку учасника з високим рангом. Його друзі просять керівництво не розглядати звернення, бо він «дуже багато зробив для NOVA».',question:'Як має діяти спільнота?',law:'Кодекс однаковий для всіх. Ситуацію потрібно розглянути за фактами, вислухати сторони й не допускати помсти чи упередженості.',choices:[
{label:'Не розглядати скаргу через високий ранг і попередні заслуги.',feedback:'Досягнення не звільняють від відповідальності. Вибіркове застосування правил руйнує довіру.'},
{label:'Розглянути факти неупереджено, вислухати сторони й діяти за спільними правилами.',feedback:'Це справедливий підхід: ні статус, ні дружба не визначають результату. Важливі факти та однакові принципи.'},
{label:'Покарати одразу, не вислуховуючи пояснень.',feedback:'Справедливість — це не поспішна кара. Потрібно перевірити факти, дати сторонам можливість бути почутими й ухвалити обґрунтоване рішення.'}]}
];
var dimensions=[
{name:'Довіра',good:'Ти допомагав будувати довіру',bad:'Довіра зазнавала ударів'},
{name:'Єдність',good:'Ти зміцнював взаємодопомогу',bad:'Твої рішення віддаляли учасників одне від одного'},
{name:'Чесність',good:'Ти підтримував чесність',bad:'Твої рішення створювали ризик несправедливості'},
{name:'Справедливість',good:'Ти підтримував однакові правила для всіх',bad:'Твої рішення послаблювали відчуття справедливості'},
{name:'Безпека',good:'Ти допомагав захищати людей',bad:'Твої рішення могли залишити когось без захисту'},
{name:'Ініціатива',good:'Ти відкривав простір для розвитку',bad:'Твої рішення стримували нові можливості'},
{name:'Відповідальність',good:'Ти брав відповідальність за спільний результат',bad:'Твої рішення перекладали або уникали відповідальності'}
];
var impactMap=[
[[-2,-1,0,-1,-1,0,-1],[2,1,0,1,1,0,1],[-1,-1,0,0,-1,0,0]],
[[-1,-2,0,-1,0,0,-1],[1,2,0,1,0,0,2],[0,-1,0,-1,0,0,-1]],
[[0,0,-2,-2,0,0,-2],[1,0,2,2,0,0,2],[0,0,-1,-1,0,0,-1]],
[[-1,-1,0,-2,0,0,-1],[1,1,1,2,0,0,2],[0,-1,0,-1,0,0,0]],
[[-2,-1,-1,-2,0,0,-2],[1,1,1,2,0,0,2],[-2,-1,-1,-2,0,0,-2]],
[[-1,-1,-2,-2,0,0,-2],[1,1,2,2,0,0,2],[-1,-1,-1,-1,0,0,-1]],
[[-1,-1,0,-2,0,0,-1],[1,1,1,2,0,0,2],[0,-1,0,-1,0,0,-1]],
[[-2,-1,0,-1,-2,0,-2],[-2,-1,0,-2,-2,0,-2],[2,1,1,1,2,0,2]],
[[-1,-1,0,-1,0,-2,-1],[1,2,0,1,0,2,1],[0,-2,0,-1,0,-1,-1]],
[[-2,-1,-2,-2,0,0,-2],[2,2,2,2,0,0,2],[0,-1,-1,-2,0,0,-1]]
];
var totals=[0,0,0,0,0,0,0],history=[];
function consequenceText(d,amount){return amount>0?dimensions[d].good+'.':amount<0?dimensions[d].bad+'.':'Тут ти не змінив цей напрям.'}
function renderFinal(){
var host=document.getElementById('final-consequence');host.replaceChildren();
var heading=document.createElement('h3');heading.textContent='СЛІД ТВОЇХ РІШЕНЬ';host.appendChild(heading);
var intro=document.createElement('p');intro.textContent='Це не оцінка тебе як людини. Це відображення тих наслідків, які створили саме твої відповіді в цій експедиції.';host.appendChild(intro);
var list=document.createElement('ul');list.className='impact-list';
dimensions.forEach(function(d,i){var li=document.createElement('li');var strong=document.createElement('strong');strong.textContent=d.name+': ';li.appendChild(strong);var value=document.createElement('span');value.textContent=totals[i]>0?d.good+'.':totals[i]<0?d.bad+'.':'У цьому напрямі твої рішення були змішаними або нейтральними.';li.appendChild(value);list.appendChild(li)});host.appendChild(list);
var strongest=totals.map(function(v,i){return {v:v,i:i}}).sort(function(a,b){return Math.abs(b.v)-Math.abs(a.v)});
var lead=document.createElement('p');lead.className='final-lead';var top=strongest[0];lead.textContent=top.v>0?'Найбільше ти допоміг зміцнити: '+dimensions[top.i].name.toLocaleLowerCase('uk')+'.':top.v<0?'Найбільше уваги після цієї експедиції потребує: '+dimensions[top.i].name.toLocaleLowerCase('uk')+'.':'Твої рішення дали змішану картину. Саме тому важливо дивитися не на одну відповідь, а на весь шлях.';host.appendChild(lead);
var sub=document.createElement('h3');sub.textContent='ТВОЇ ДЕСЯТЬ РІШЕНЬ';host.appendChild(sub);
var choices=document.createElement('ol');choices.className='choice-history';history.forEach(function(item){var li=document.createElement('li');var title=document.createElement('strong');title.textContent=item.title;li.appendChild(title);var answer=document.createElement('p');answer.textContent=item.answer;li.appendChild(answer);var effect=document.createElement('p');effect.className='history-effect';effect.textContent=item.effect;li.appendChild(effect);choices.appendChild(li)});host.appendChild(choices);
var close=document.createElement('p');close.className='final-lead';close.textContent='Тепер ти бачиш: кожне рішення щось змінює. Кодекс живе не на сторінці — він проявляється у вчинках людей.';host.appendChild(close);
}
var form=document.getElementById('key-form'),input=document.getElementById('key-answer'),feedback=document.getElementById('key-feedback');
var gate=document.getElementById('key-gate'),opening=document.getElementById('story-opening'),panel=document.getElementById('mission-panel'),finalPanel=document.getElementById('final-panel');
var index=0,selected=null,lastImpact=null,impactRecords=[];
var STORAGE_KEY='nova-expedition-002-progress',savedProgress=null;
try{savedProgress=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');if(savedProgress&&savedProgress.version===1&&savedProgress.unlocked){index=Math.max(0,Math.min(10,Number(savedProgress.index)||0));if(Array.isArray(savedProgress.totals)&&savedProgress.totals.length===7)totals=savedProgress.totals;if(Array.isArray(savedProgress.history))history=savedProgress.history;lastImpact=savedProgress.lastImpact||null;}else savedProgress=null;}catch(e){savedProgress=null;}
function saveProgress(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify({version:1,unlocked:true,index:index,totals:totals,history:history,lastImpact:lastImpact}));}catch(e){}}
function normalize(value){return String(value||'').normalize('NFC').toLocaleLowerCase('uk').replace(/[’‘ʼʻ\x60]/g,"'").replace(/[.!?,:;«»"“”]/g,'').replace(/\s+/g,'').trim()}
function show(el){el.hidden=false;el.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}
form.addEventListener('submit',function(event){event.preventDefault();if(normalize(input.value)==='людицеголовне'){gate.hidden=true;saveProgress();show(opening)}else{feedback.textContent='Це ще не той ключ. Пригадай головне відкриття.';input.focus()}});
document.getElementById('begin-missions').addEventListener('click',function(){opening.hidden=true;show(panel);renderMission()});
function renderMission(){
var m=missions[index];selected=null;
var echo=document.getElementById('decision-echo');if(index>0&&lastImpact){echo.hidden=false;echo.textContent='ВІДЛУННЯ ПОПЕРЕДНЬОГО РІШЕННЯ · '+consequenceText(lastImpact.dimension,lastImpact.amount)+' Це вже частина ситуації, у якій ти робиш наступний вибір.';}else{echo.hidden=true;}
document.getElementById('mission-counter').textContent='ВИПРОБУВАННЯ '+String(index+1).padStart(2,'0')+' / 10';
document.getElementById('progress-fill').style.width=(index/10*100)+'%';
document.getElementById('mission-number').textContent=String(index+1).padStart(2,'0')+' — ПРИНЦИП NOVA';
document.getElementById('mission-title').textContent=m.title;
document.getElementById('mission-scene').textContent=m.scene;
document.getElementById('mission-question').textContent=m.question;
var choices=document.getElementById('mission-choices');choices.replaceChildren();
m.choices.forEach(function(choice,i){var b=document.createElement('button');b.type='button';b.className='choice';b.textContent=(i+1)+'. '+choice.label;b.addEventListener('click',function(){choose(i)});choices.appendChild(b)});
document.getElementById('mission-response').hidden=true;
document.getElementById('next-mission').textContent=index===9?'ЗАВЕРШИТИ ЕКСПЕДИЦІЮ →':'НАСТУПНИЙ ПРИНЦИП →';
}
function choose(i){
selected=i;var m=missions[index],choice=m.choices[i],impact=impactMap[index][i];
impactRecords.push({previous:lastImpact});impact.forEach(function(v,d){totals[d]+=v});history.push({title:m.title,answer:choice.label,effect:choice.feedback});
var largest=impact.map(function(v,d){return {v:v,d:d}}).sort(function(a,b){return Math.abs(b.v)-Math.abs(a.v)})[0];lastImpact={dimension:largest.d,amount:largest.v};
document.getElementById('response-heading').textContent='НАСЛІДОК ТВОГО РІШЕННЯ';
document.getElementById('response-text').textContent=choice.feedback+' Наслідок не зникає після цього випробування: він додається до загальної картини твоїх рішень і відгукнеться далі.';
document.getElementById('law-reveal').textContent='ВІДКРИТИЙ ПРИНЦИП: '+m.law;
document.querySelectorAll('.choice').forEach(function(b,n){b.disabled=true;b.setAttribute('aria-pressed',String(n===i))});
document.getElementById('mission-response').hidden=false;
document.getElementById('mission-response').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});
}
document.getElementById('try-again').addEventListener('click',function(){if(selected!==null){impactMap[index][selected].forEach(function(v,d){totals[d]-=v});history.pop();var prior=impactRecords.pop();lastImpact=prior?prior.previous:null;}selected=null;document.getElementById('mission-response').hidden=true;document.querySelectorAll('.choice').forEach(function(b){b.disabled=false;b.removeAttribute('aria-pressed')})});
document.getElementById('next-mission').addEventListener('click',function(){if(selected===null)return;index++;saveProgress();if(index<missions.length){renderMission()}else{panel.hidden=true;document.getElementById('progress-fill').style.width='100%';renderFinal();show(finalPanel)}});
document.getElementById('restart-expedition').addEventListener('click',function(){try{localStorage.removeItem(STORAGE_KEY)}catch(e){} location.reload()});
if(savedProgress&&savedProgress.unlocked){gate.hidden=true;if(index>=10){panel.hidden=true;renderFinal();show(finalPanel)}else if(index>0){opening.hidden=true;show(panel);renderMission()}else{show(opening)}}
})();