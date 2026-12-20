from pathlib import Path
from html.parser import HTMLParser
import re
root=Path(__file__).resolve().parents[1]
h=(root/'Актуальное/14 — Калькулятор боёв/encounter-calculator.html').read_text(encoding='utf-8')
class Structure(HTMLParser):
 def __init__(self):super().__init__();self.stack=[];self.ids=[];self.errors=[];self.anchors=[];self.parents={}
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:self.ids.append(a['id']);self.parents[a['id']]=[x[1] for x in self.stack if x[1]]
  if tag=='a' and a.get('href','').startswith('#'):self.anchors.append(a['href'][1:])
  if tag not in ['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']:self.stack.append((tag,a.get('id')))
 def handle_endtag(self,tag):
  if not self.stack or self.stack[-1][0]!=tag:self.errors.append((tag,self.stack[-4:]));return
  self.stack.pop()
s=Structure();s.feed(h)
assert not s.errors,s.errors[:10]
assert not s.stack,s.stack
assert len(s.ids)==len(set(s.ids)),'Duplicate ids'
refs=set(re.findall(r"\$\('([A-Za-z][A-Za-z0-9-]*)'\)",h))
assert not refs-set(s.ids),refs-set(s.ids)
assert not set(s.anchors)-set(s.ids),set(s.anchors)-set(s.ids)
assert 'groupPanel' not in s.parents.get('generatorPanel',[])
assert 'encounter' not in s.parents['generatorPanel']
assert 'catalogFilters' in s.parents['sourceFilter']
assert 'waveDetails' not in s.parents['activeWave']
assert 'groupPanel' in s.parents['saveParty']
assert 'encounter' in s.parents['saveFolder']
assert 'groupPanel' in s.parents['targetRadios']
assert 'generatorPanel' not in s.parents['targetRadios']
assert 'catalogFilters' in s.parents['sourceChoiceList']
print('Balanced HTML; unique ids; all control references and navigation targets exist; block nesting verified')
