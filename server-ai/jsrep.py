import re
def pat(t):
    out=''
    for c in t:
        if ord(c)<128: out+=re.escape(c)
        else: out+='(?:%s|\\\\u%04[xX]|\\\\u%04x|\\\\u%04X)'.replace('%04[xX]','') % (re.escape(c), ord(c), ord(c)) if False else '(?:%s|\\\\u(?i:%04x))' % (re.escape(c), ord(c))
    return out
def esc(t): return ''.join(c if ord(c)<128 else '\\u%04X'%ord(c) for c in t)
def rep(s, old, new, count=1, must=True):
    p=re.compile(pat(old))
    ms=list(p.finditer(s))
    if must and len(ms)!=count: raise SystemExit('count %d != %d for %r'%(len(ms),count,old))
    return p.sub(lambda m: esc(new), s)
