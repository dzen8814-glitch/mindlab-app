import sys; sys.path.insert(0,'/home/claude/mindlab-app/server-ai')
from jsrep import esc
P='/home/claude/mindlab-app/app.js'
s=open(P,encoding='utf8').read()
assert 'mlAdv' not in s
i=s.find('N["ch-matrix-sub"]'); j=s.find('N["',i+5); seg=s[i:j]
def r1(a,b):
    global seg
    assert seg.count(a)==1,(a,seg.count(a)); seg=seg.replace(a,b)
DP='(()=>{let D=new Date();return D.getFullYear()+"-"+String(D.getMonth()+1).padStart(2,"0")+"-"+String(D.getDate()).padStart(2,"0")})()'
# 1) при открытии: если главное прошлого дня сделано в прошлую дату, открываем следующий день
adv=('mlAdv(){try{let T='+DP+',ok=this.mlRead("ml-dayok-general")||{},ks=Object.keys(ok).map(Number).filter(n=>n>=1&&n<=21),mx=ks.length?Math.max.apply(0,ks):0,d=this.mlRead("ml-dayn-general")||1;'
     'if(mx&&d<=mx&&mx<21&&ok[mx]<T){let nd=mx+1;this.mlWrite("ml-dayn-general",nd),this._adv=nd}}catch{}}')
r1('constructor(t){super(t);let i=this.dayNum(),o=this.mlRead("ml-step-general")||{};this.state={done:this.mlDoneGet(i),stepV:o[i]||""}}',
   adv+'constructor(t){super(t);this.mlAdv();let i=this.dayNum(),o=this.mlRead("ml-step-general")||{};this.state={done:this.mlDoneGet(i),stepV:o[i]||""};this._adv&&(this.state.toastText=esc_NEW,this.state.toastOn=!0,this._tt=setTimeout(()=>this.setState({toastOn:!1}),3200))}')
seg=seg.replace('esc_NEW',esc('"Новый день: «"+this.dayData().theme+"». Главное на сегодня: шаг к цели и 5 минут."'))
# 2) запоминаем дату, когда главное дня сделано
r1('this.mlWrite("ml-today",{track:"general"',
   'o.length&&!r&&(()=>{let ok=this.mlRead("ml-dayok-general")||{};ok[this.dayNum()]||(ok[this.dayNum()]='+DP+',this.mlWrite("ml-dayok-general",ok))})(),this.mlWrite("ml-today",{track:"general"')
s=s[:i]+seg+s[j:]
m=open('/home/claude/mindlab-app/server-ai/stack_offer.src.js',encoding='utf8').read()
s=s.rstrip()+'\n'+m
open(P,'w',encoding='utf8').write(s); print('ok')
