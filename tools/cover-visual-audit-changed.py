"""Run tools/cover-visual-audit.py but download only rows whose cover changed since a previous audit.

  python tools/cover-visual-audit-changed.py <previous cover-visual-audit.json>

A row is reused only when id, title, source and URL are all identical to the previous audit; everything else goes through
the normal audit. Honours COVER_AUDIT_SRC / COVER_AUDIT_OUTDIR like the full audit. Reused rows are not re-downloaded, so
this does not detect a remote image that changed in place: the full audit (or approved-display-test --fetch) does that.
"""
import copy, json, os, sys
HERE=os.path.dirname(os.path.abspath(__file__))
PREV={r['id']:r for r in json.load(open(sys.argv[1],encoding='utf-8'))['rows']}
KEY=('title','source','url')
MARK="source_rows=data['rows']\n"
src=open(os.path.join(HERE,'cover-visual-audit.py'),encoding='utf-8').read()
assert src.count(MARK)==1
fetched=[]
def wrap(full):
    def audit_row(r):
        p=PREV.get(r['id'])
        if p and all(p.get(k)==r.get(k) for k in KEY): return copy.deepcopy(p)
        fetched.append(r['id']); return full(r)
    return audit_row
g={'__name__':'__main__','__file__':os.path.join(HERE,'cover-visual-audit.py'),'_wrap':wrap}
exec(compile(src.replace(MARK,'audit_row=_wrap(audit_row)\n'+MARK),'cover-visual-audit.py','exec'),g)
print('audited fresh:',len(set(fetched)),sorted(set(fetched)))
