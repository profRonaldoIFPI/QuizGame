# Arduino falso: cria uma porta serial virtual. O que o app envia sai no stdout;
# o que chega no stdin é enviado ao app.
import os, pty, sys, tty, select
m, s = pty.openpty()
tty.setraw(s)
print(os.ttyname(s), flush=True)
buf = b""
while True:
    r, _, _ = select.select([m, 0], [], [])
    if m in r:
        buf += os.read(m, 1024)
        while b"\n" in buf:
            linha, buf = buf.split(b"\n", 1)
            print(linha.decode().strip(), flush=True)
    if 0 in r:
        d = os.read(0, 1024)
        if not d: break
        os.write(m, d.replace(b"\n", b"\r\n"))
