#!/usr/bin/env python3
"""One map per flow (docs/architecture/flows/*.svg), in the same style as v1.svg: only the boxes the
flow touches, arrows numbered in order. The flows below are the example to replace.
Run: docs/architecture/render.sh"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from draw import box, arrow, svg  # also redraws v1, unchanged

OUT = os.path.join(os.path.dirname(__file__), "flows")
os.makedirs(OUT, exist_ok=True)
def save(name, w, h, title, sub, parts):
    open(os.path.join(OUT, name + ".svg"), "w").write(svg(w, h, title, sub, "".join(parts)))

web = lambda x, y, cap=None: box(x, y, "Navegador", "Nuxt 4 SPA", "slate", cap, icons=("laptop",))
api = lambda x, y, cap=None: box(x, y, "API Go", "Lambda", "indigo", cap, icons=("terminal",), kind="part")
db = lambda x, y, cap=None: box(x, y, "Postgres", "Neon", "red", cap, icons=("database",))
s3 = lambda x, y, cap=None: box(x, y, "S3 · Capas", "uploads/ → covers/", "green", cap, icons=("folder",))

save("1-capa", 1560, 540, "Fluxo 1 · Criar Projeto com Capa", "O arquivo vai direto ao S3 porque o Lambda limita a request a 6 MB; a API só assina, confere e grava. O que sobra em uploads/ some em 1 dia.", [
    web(40, 220), api(460, 220), db(880, 100), s3(1300, 220),
    arrow([(260, 236), (460, 236)], "1. pede URL · 4. salva", flow="capa"),
    arrow([(460, 268), (260, 268)], "2. URL · 7. 201 + Capa", flow="capa"),
    arrow([(150, 284), (150, 480), (1410, 480), (1410, 284)], "3. POST do arquivo direto ao S3, em uploads/", at=0.5, flow="capa"),
    arrow([(680, 252), (1300, 252)], "5. confere tamanho e tipo · move para covers/", at=0.5, flow="capa"),
    arrow([(570, 220), (570, 132), (880, 132)], "6. grava o Projeto", at=0.6, flow="req"),
])

save("2-deploy", 1160, 500, "Fluxo 2 · Deploy", "O Terraform cuida da infra; o pipeline publica o código, e o rollback é só virar o alias.", [
    box(40, 240, "GitHub Actions", "push na main · testes", "slate", icons=("github",)),
    box(460, 100, "IAM · OIDC", "role de escrita", "slate", icons=("shield",)),
    db(460, 380, "conexão direta, sem pooler"),
    box(880, 240, "alias live", "versão N → N+1", "indigo", icons=("branch",), kind="part"),
    arrow([(150, 240), (150, 132), (460, 132)], "1. OIDC, sem chave", at=0.6, flow="deploy"),
    arrow([(150, 304), (150, 412), (460, 412)], "2. migrations", at=0.6, flow="deploy"),
    arrow([(260, 256), (880, 256)], "3. publica versão · vira alias", flow="deploy"),
    arrow([(260, 288), (880, 288)], "4. GET /health · falhou? alias volta", flow="deploy"),
])
print("flows ok")
