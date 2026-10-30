from pathlib import Path
import argparse,json,sys
from PIL import Image

def validate(c):
    errors=[];warnings=[];seen=set()
    def check(path,required=True,alpha=False):
        if not path:return
        p=Path('public')/path
        if not p.is_file():
            (errors if required else warnings).append(f'Missing {p}'+('' if required else ' (optional; fallback used)'));return
        if str(p) in seen:return
        seen.add(str(p))
        try:
            with Image.open(p) as im:
                im.verify()
            with Image.open(p) as im:
                if alpha and ('A' not in im.getbands() or im.getchannel('A').getextrema()[0]==255):warnings.append(f'{p}: no transparent pixels; check opaque rectangle/baked-in face.')
        except Exception as e:errors.append(f'{p}: unreadable image: {e}')
    for pid,s in c['speakers'].items():
        if s.get('head') and s.get('body'):check(s['head'],alpha=True);check(s['body'],alpha=True)
        else:check(s['base'],alpha=True)
        check(s.get('faceMask'),alpha=True)
        for kind,a in s['face'].items():
            required=list('ABCDEF') if kind=='mouth' else ['normal','closed'] if kind=='eyes' else ['normal']
            for k in required:
                if not a['sprites'].get(k):errors.append(f'{pid}.{kind}: missing required mapping {k}')
            for k,path in a['sprites'].items():check(path,k in required,True)
    layout=c['set'];check(layout['background']['path'])
    check(layout['chairs']['path'],alpha=True);check(layout['table']['path'],alpha=True)
    warnings.append('Automatic image inspection cannot detect a baked-in mouth/eyes reliably. Inspect with preview --debug.')
    return {'errors':errors,'warnings':warnings,'checkedImages':len(seen)}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--config',default='config/project.json');a=p.parse_args()
    report=validate(json.loads(Path(a.config).read_text()));Path('data').mkdir(exist_ok=True);Path('data/assets-validation.json').write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2));sys.exit(bool(report['errors']))
