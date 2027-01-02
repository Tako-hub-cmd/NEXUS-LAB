"""Builds NEXUS-Internal.zip from dist-internal: page, Windows starter, guide and only the sources it uses."""
import json, pathlib, re, zipfile
root = pathlib.Path(__file__).resolve().parent.parent
dist, name = root / 'dist-internal', 'NEXUS-Internal'
pkg = json.loads((root / 'package.json').read_text())
pkg['scripts'] = {k: pkg['scripts'][k] for k in ('build:internal', 'typecheck')}
ts = json.loads((root / 'tsconfig.json').read_text())
ts['include'] = ['src', 'standalone']
used = [p for p in json.loads((dist / 'sources.json').read_text()) if (root / p).is_file()]
# Type-only modules leave no trace in the bundle, so follow the imports as well.
used += [p.relative_to(root).as_posix() for p in (root / 'src').rglob('*.d.ts')]
todo, seen = list(used), set(used)
while todo:
    f = todo.pop()
    if not f.endswith(('.ts', '.tsx')): continue
    for m in re.findall(r"from '([^']+)'|import '([^']+)'", (root / f).read_text()):
        m = m[0] or m[1]
        base = root / 'src' / m[2:] if m.startswith('@/') else (root / f).parent / m if m.startswith('.') else None
        for c in [base, *(base.with_name(base.name + e) for e in ('.ts', '.tsx'))] if base else []:
            if c.is_file():
                r = c.resolve().relative_to(root).as_posix()
                if r not in seen: seen.add(r); todo.append(r)
with zipfile.ZipFile(dist / f'{name}.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.write(dist / 'NEXUS-Internal.html', f'{name}/NEXUS-Internal.html')
    for f in sorted((root / 'standalone/package').iterdir()): z.write(f, f'{name}/{f.name}')
    for f in sorted(seen | {'standalone/index.html', 'standalone/main.tsx', 'standalone/vite.config.ts', 'package-lock.json'}): z.write(root / f, f'{name}/source/{f}')
    z.writestr(f'{name}/source/package.json', json.dumps(pkg, indent=2)); z.writestr(f'{name}/source/tsconfig.json', json.dumps(ts, indent=2))
print(dist / f'{name}.zip', len(seen), 'source files')
