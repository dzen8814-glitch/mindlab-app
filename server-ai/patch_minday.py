import re, jsrep
from jsrep import rep, esc, pat
P='/home/claude/mindlab-app/app.js'
s=open(P,encoding='utf8').read()
assert 'kCore' not in s
# --- тексты
s=rep(s,'15–20 минут в день, разбитые на короткие дела по 1–5 минут: утром шаг к цели, днём практика, вечером медитация и итог дня.','От 5 минут в день. Обязателен один шаг к цели: выбрать дело и 5 минут таймера. Практика, медитация и итог дня по желанию, если есть время.')
s=rep(s,'Каждый день 15–20 минут коротких дел по 1–5 минут.','Каждый день от 5 минут: один шаг к цели, остальные короткие дела по желанию.')
s=rep(s,'≈ 15–20 МИН В ДЕНЬ','ОТ 5 МИН В ДЕНЬ')
s=rep(s,'15–20 минут в день','От 5 минут в день',count=1)
s=s.replace('["15-20"]','["5+"]',1)
s=rep(s,'дыхание, разбор мысли, статья, 3 минуты','дыхание, разбор мысли, статья · по желанию')
s=rep(s,'оценки в дневнике, 1 минута','оценки в дневнике, 1 минута · по желанию')
m=re.search(pat('Медитация с колокольчиком'),s); n=re.compile(pat('5 минут перед сном')).search(s,m.end()); assert n.start()-m.end()<300
s=s[:n.start()]+esc('5 минут перед сном · по желанию')+s[n.end():]
# --- логика дня
i=s.find('N["ch-matrix-sub"]'); j=s.find('N["',i+5); seg=s[i:j]
def r1(a,b):
    global seg
    assert seg.count(a)==1,(a,seg.count(a)); seg=seg.replace(a,b)
CORE='/^(step|start|stack)$/'
r1('o=this.dayTasks().filter(e=>this.mlWithStack()||!e.stack)','o=this.dayTasks().filter(e=>this.mlWithStack()||!e.stack).filter(e=>'+CORE+'.test(e.id))')
r1('l=r.findIndex(O=>!e[O.id]),b=r.filter(O=>e[O.id]).length','kCore=r.filter(O=>'+CORE+'.test(O.id)),kL=kCore.findIndex(O=>!e[O.id]),l=kL>=0?r.indexOf(kCore[kL]):r.findIndex(O=>!e[O.id]),b=kCore.filter(O=>e[O.id]).length')
r1('a=r.map(O=>({bg:e[O.id]','a=kCore.map(O=>({bg:e[O.id]')
r1('allDone:l<0','allDone:kL<0')
r1('total:String(r.length)','total:String(kCore.length)')
r1('sub:O.sub,','sub:'+CORE+'.test(O.id)?O.sub:O.sub+'+esc('" · по желанию"')+',')
# nextLine
a=seg.find(',s=l<0?'); b=seg.find(',d={step:"step"',a); assert 0<b-a<1500
seg=seg[:a]+esc(',s=kL<0?(l<0?"Все дела на сегодня сделаны. Можно отдыхать.":"День засчитан: главное сделано. Если есть время, следующее по желанию: «"+r[l].title+"».") :b===0?"Главное на сегодня: «"+kCore[kL].title+"». Остальное по желанию, если будет время. Нажми, чтобы открыть.":"Осталось главное: «"+kCore[kL].title+"». Нажми, чтобы открыть."')+seg[b:]
# toast after marking
a=seg.find('x(R<0?'); b=seg.find('),clearTimeout(this._ot)',a); assert 0<b-a<1500
seg=seg[:a]+esc('x((()=>{let kc=r.filter(q=>'+CORE+'.test(q.id)),kd=kc.filter(q=>Z[q.id]).length,kn=kc.find(q=>!Z[q.id]),wasCore='+CORE+'.test(O);return kn?"Сделано "+kd+" из "+kc.length+". Дальше: "+kn.title.toLowerCase()+".":wasCore?"День "+this.dayNum()+" засчитан. Остальное по желанию.":R<0?"Все дела на сегодня сделаны. Можно отдыхать.":"Отмечено. Если есть время: «"+r[R].title+"»."})()')+seg[b:]
s=s[:i]+seg+s[j:]
open(P,'w',encoding='utf8').write(s); print('ok')
