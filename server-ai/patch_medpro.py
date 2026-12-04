import sys; sys.path.insert(0,'/home/claude/mindlab-app/server-ai')
from jsrep import esc, rep
P='/home/claude/mindlab-app/app.js'
s=open(P,encoding='utf8').read()
assert 'ml-prac' not in s
i=s.find('N["ch-matrix-sub"]'); j=s.find('N["',i+5); seg=s[i:j]
def r1(a,b):
    global seg
    assert seg.count(a)==1,(a,seg.count(a)); seg=seg.replace(a,b)
DP='(()=>{let D=new Date();return D.getFullYear()+"-"+String(D.getMonth()+1).padStart(2,"0")+"-"+String(D.getDate()).padStart(2,"0")})()'
# длина медитации: первые 3 раза 3 минуты
r1('renderVals0(){let t=this.state||{},',
   'mlMedN(){let p=this.mlRead("ml-prac")||{};return Object.keys(p).filter(k=>p[k]&&p[k].med).length}mlMedLen(){return this.mlMedN()<3?180:300}renderVals0(){let t=this.state||{},')
r1('left:O==="med"||O==="timer"?300:','left:O==="med"?this.mlMedLen():O==="timer"?300:')
r1('c=300,h=t.left??c','c=g==="med"?this.mlMedLen():300,h=t.left??c')
r1('sub:/^(step|start|stack)$/.test(O.id)?O.sub:O.sub+',
   'sub:/^(step|start|stack)$/.test(O.id)?O.sub:(O.id==="med"&&this.mlMedLen()<300?O.sub.replace("5 ","3 "):O.sub)+')
r1('what:O.what,','what:O.id==="med"&&this.mlMedLen()<300?O.what.replace("5 ","3 "):O.what,')
# журнал практик по датам + факт после практики
FACTS=["Короткие практики внимания работают даже у новичков: после четырёх занятий у людей улучшилась рабочая память и стало меньше усталости.",
       "После двух недель коротких практик студенты реже отвлекались на посторонние мысли во время теста.",
       "В Стэнфорде 5 минут циклических вздохов в день за месяц улучшили настроение сильнее, чем обычная медитация.",
       "В обзоре 47 исследований практики осознанности умеренно снижали тревогу, и эффект держался месяцами.",
       "Длинный выдох включает парасимпатическую систему: пульс немного замедляется, телу проще успокоиться."]
fx='['+','.join('"'+f+'"' for f in FACTS)+']'
r1('F=O=>{let Z=',
   'F=O=>{/^(med|breathe|body|notice)$/.test(O)&&(()=>{let p=this.mlRead("ml-prac")||{},d='+DP+';p[d]=Object.assign({},p[d]||{},{[O]:1});let ks=Object.keys(p).sort().slice(-60),q={};ks.forEach(k=>q[k]=p[k]);this.mlWrite("ml-prac",q);this._fact='+fx+'[Object.keys(q).length%5]})();let Z=')
# тост: после практики показать факт и подольше
a=seg.find('x((()=>{let kc='); assert a>0
r1('x=O=>{clearTimeout(this._tt),this.setState({toastText:O,toastOn:!0}),this._tt=setTimeout(()=>this.setState({toastOn:!1}),2600)}',
   'x=O=>{let fx=this._fact;this._fact=null;fx&&(O=O+" "+fx);clearTimeout(this._tt),this.setState({toastText:O,toastOn:!0}),this._tt=setTimeout(()=>this.setState({toastOn:!1}),fx?7000:2600)}')
s=s[:i]+seg+s[j:]
# Платон: сравнение дней с практикой и без (в заметку дня)
old="if (!get('ml-pl-first')) o.push('первая заметка: да');"
new=("try { var pr = get('ml-prac') || {}, di2 = get('ml-diary') || {}, w = [], wo = []; Object.keys(di2).forEach(function (d) { var v = di2[d]; if (!Array.isArray(v) || v[4] == null) return; (pr[d] && (pr[d].med || pr[d].breathe) ? w : wo).push(v[4]); }); "
     "var av = function (a) { return Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length * 10) / 10; }; "
     "if (w.length >= 3 && wo.length >= 3) o.push('спокойствие в дневнике: в дни с медитацией или дыханием в среднем ' + av(w) + ' (дней ' + w.length + '), без них ' + av(wo) + ' (дней ' + wo.length + ')'); } catch (e) {}\n    "+old)
s=rep(s,old,new)
open(P,'w',encoding='utf8').write(s); print('ok')
