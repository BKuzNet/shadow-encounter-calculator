from pathlib import Path
from html.parser import HTMLParser
import re,shutil,zipfile
root=Path(__file__).resolve().parents[1]
source=root/'Актуальное/14 — Калькулятор боёв'
target=Path('C:/Users/boris/AppData/Local/Temp/shadow_encounter')
class Ids(HTMLParser):
    def __init__(self):super().__init__();self.ids=set()
    def handle_starttag(self,tag,attrs):
        for key,value in attrs:
            if key=='id':self.ids.add(value)
html=(source/'encounter-calculator.html').read_text(encoding='utf-8')
parser=Ids();parser.feed(html)
refs=set(re.findall(r"\$\('([A-Za-z][A-Za-z0-9-]*)'\)",html))
assert not refs-parser.ids,refs-parser.ids
assert 'версия 3.6' in html
target.mkdir(parents=True,exist_ok=True)
for name in ['encounter-calculator.html','monsters.csv','Shadow_Encounter_Calculator.zip']:
    shutil.copy2(source/name,target/name)
    assert (target/name).read_bytes()==(source/name).read_bytes()
with zipfile.ZipFile(target/'Shadow_Encounter_Calculator.zip') as z:
    assert all(z.read(n)==(source/n).read_bytes() for n in z.namelist())
print('Verified version 3.6; static UI references present; staged archive bytes:',(target/'Shadow_Encounter_Calculator.zip').stat().st_size)
