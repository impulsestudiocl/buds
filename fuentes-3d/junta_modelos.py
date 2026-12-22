"""Último paso de los modelos: mete cada .bin dentro de su .json (base64), porque algunos servidores rechazan .bin.
Uso: python junta_modelos.py   (después de exporta.py, estuche.py, empaca_rocas.py u hornea_sala.py)"""
import base64, glob, json, os
for b in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modelos', '*.bin')):
    j = b[:-4] + '.json'; d = json.load(open(j)); d['datos'] = base64.b64encode(open(b, 'rb').read()).decode(); json.dump(d, open(j, 'w'), separators=(',', ':')); os.remove(b); print(os.path.basename(j), os.path.getsize(j) // 1024, 'KB')
