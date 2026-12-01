import re, sys, os
B=os.path.dirname(os.path.abspath(__file__))+'/x/xl/'
wb=open(B+'workbook.xml').read(); rels=open(B+'_rels/workbook.xml.rels').read()
rid={m[1]:m[0] for m in re.findall(r'<Relationship Id="([^"]+)"[^>]*Target="([^"]+)"',rels) for _ in [0]} if False else None
rmap=dict(re.findall(r'Id="([^"]+)"[^>]*?Target="([^"]+)"',rels))
rmap.update({a:b for b,a in re.findall(r'Target="([^"]+)"[^>]*?Id="([^"]+)"',rels)})
sheets={}
for name,r in re.findall(r'<sheet name="([^"]+)"[^>]*?r:id="([^"]+)"',wb):
    sheets[name.replace('&amp;','&')]=B+rmap[r].replace('/xl/','')
def cell(sheet,ref):
    s=open(sheets[sheet]).read()
    m=re.search(r'<c r="%s"[^>]*?(?:/>|>(.*?)</c>)'%ref,s,re.S)
    return m.group(0)[:600] if m else None
if __name__=='__main__':
    for a in sys.argv[1:]:
        sh,ref=a.rsplit('!',1); print(a,'=>',cell(sh,ref))
