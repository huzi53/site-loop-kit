"""Read-only unlinked-mention scan. Usage:
python -I unlinked-mentions.py <vault> --out <file> [--min-len 5] [--stop a,b] [--never-linked] [--sample 20 --seed 1] [--self-test]
A hit = a note's text names another note (file name or alias) as plain text, outside [[links]], code, URLs, frontmatter."""
import os, re, sys, time, random
from collections import Counter

FM = re.compile(r'\A---\n.*?\n---[ \t]*(\n|\Z)', re.S)
MASKS = [re.compile(p, re.S) for p in (
    r'```.*?(```|\Z)', r'~~~.*?(~~~|\Z)', r'`[^`\n]*`',
    r'!?\[\[[^\]]*\]\]', r'\]\([^)\s]*\)', r'<?(https?://|www\.)[^\s>)\]]+', r'(?<![\w.@-])(?:[\w-]+\.)+[a-z]{2,}(?![\w.])(?:/[^\s)\]|]*)?')]  # last: bare domains like docs.example.com
LINK = re.compile(r'!?\[\[([^\]\|#^]*)')
STOP = 'database,databases,security,backend,organisations'  # generic words


def load(vault):
    notes = {}
    for root, dirs, fs in os.walk(vault):
        dirs[:] = [d for d in dirs if d not in ('.obsidian', 'Archive', '.trash')]
        for f in fs:
            if f.endswith('.md'):
                p = os.path.join(root, f)
                notes[os.path.relpath(p, vault).replace('\\', '/')] = open(p, encoding='utf-8-sig', errors='replace').read().replace('\r\n', '\n')
    return notes


def aliases(s):
    m = FM.match(s)
    if not m:
        return []
    out, inlist = [], False
    for line in m.group(0).splitlines()[1:-1]:
        k = re.match(r'^aliases:\s*(.*)$', line)
        if k:
            v = k.group(1).strip()
            if v.startswith('['):
                out += [x.strip().strip('"\'') for x in v.strip('[]').split(',')]
            elif v:
                out.append(v.strip('"\''))
            inlist = not v
        elif inlist and re.match(r'^\s+-\s+', line):
            out.append(re.sub(r'^\s+-\s+', '', line).strip().strip('"\''))
        elif not line.startswith(' '):
            inlist = False
    return [a for a in out if a]


def mask(s):
    """Blank out skipped parts with spaces of the same length, so lines and positions stay put."""
    blank = lambda m: re.sub(r'[^\n]', ' ', m.group(0))
    s = FM.sub(blank, s, count=1)
    for rx in MASKS:
        s = rx.sub(blank, s)
    return s


def scan(notes):
    owner = {}  # lowercased term -> note rel (first wins on clash)
    for rel, s in notes.items():
        for t in [os.path.basename(rel)[:-3]] + aliases(s):
            owner.setdefault(t.lower(), rel)
    terms = sorted(owner, key=len, reverse=True)  # longest first: "Rocket Plan Research" beats "Rocket Plan"
    rx = re.compile(r'(?<!\w)(?:' + '|'.join(map(re.escape, terms)) + r')(?!\w)', re.I)
    base = {os.path.basename(r)[:-3].lower(): r for r in notes}
    hits = []
    for rel, s in notes.items():
        linked = {base.get(os.path.basename(t.strip()).lower().removesuffix('.md')) for t in LINK.findall(s)}
        m_s, lines = mask(s), s.split('\n')
        for m in rx.finditer(m_s):
            tgt = owner[m.group(0).lower()]
            if tgt == rel:
                continue
            ln = m_s.count('\n', 0, m.start())
            hits.append(dict(src=rel, tgt=tgt, term=m.group(0), line=ln + 1, text=lines[ln].strip(), linked_elsewhere=tgt in linked))
    return hits


def keep(h, min_len, stop, never_linked=False):
    return len(h['term']) >= min_len and h['term'].lower() not in stop and not (never_linked and h['linked_elsewhere'])


def self_test():
    notes = {
        'Projects/Rocket Plan/Rocket Plan.md': '---\ntype: hub\n---\nRocket Plan hub. See Blue Cafe.',
        'Projects/Blue Cafe House/Blue Cafe House.md': '---\naliases:\n  - Blue Cafe\n---\nbody',
        'Ref/Index.md': '---\ntype: x\n---\n',
        'A.md': ('---\ntitle: Rocket Plan\n---\n[[Rocket Plan]] and [[Rocket Plan|rocket plan]] and ![[Rocket Plan]]\n'
                 'plain rocket plan here\n`Rocket Plan` inline\n```\nRocket Plan fenced\n```\n'
                 'Rocket Planner is not it. https://x.com/Index index.io/x Index\n'),  # URL + bare domain must not add Index hits
    }
    h = scan(notes)
    a = [x for x in h if x['src'] == 'A.md']
    assert [(x['tgt'], x['line']) for x in a if 'Rocket' in x['tgt']] == [('Projects/Rocket Plan/Rocket Plan.md', 5)], a  # only the plain, case-insensitive one
    assert all(x['linked_elsewhere'] for x in a if 'Rocket' in x['tgt'])
    assert not any(x['src'] == x['tgt'] for x in h), 'own title counted'
    assert any(x['src'].endswith('Rocket Plan.md') and x['tgt'].endswith('Blue Cafe House.md') for x in h), 'block-list alias missed'
    assert not any(x['src'].endswith('Rocket Plan.md') and x['term'].lower() == 'rocket plan' for x in h)
    idx = [x for x in a if x['term'] == 'Index']
    assert len(idx) == 1 and not keep(idx[0], 6, set()), 'min-len filter'
    assert mask('ab\n`cd`\nef').count('\n') == 2
    nl = [x for x in h if keep(x, 0, set(), never_linked=True)]  # --never-linked: drop hits whose note links the target anywhere
    assert not any(x['src'] == 'A.md' and 'Rocket' in x['tgt'] for x in nl), 'never-linked kept a linked target'
    assert any(x['src'].endswith('Rocket Plan.md') and x['tgt'].endswith('Blue Cafe House.md') for x in nl), 'never-linked dropped an unlinked one'
    print('self-test ok')


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


if __name__ == '__main__':
    sys.stdout.reconfigure(errors='replace')  # Windows cp1252 console can't print emoji from notes
    if '--self-test' in sys.argv:
        self_test()
        sys.exit()
    vault, out = os.path.abspath(sys.argv[1]), os.path.abspath(arg('--out', 'unlinked.txt'))
    if os.path.commonpath([vault, out]) == vault:
        sys.exit('refusing to write inside the vault')
    min_len, stop = int(arg('--min-len', 5)), {x.strip().lower() for x in arg('--stop', STOP).split(',') if x.strip()}
    t0 = time.perf_counter()
    notes = load(vault)
    hits = scan(notes)
    nl = '--never-linked' in sys.argv
    filt = [h for h in hits if keep(h, min_len, stop, nl)]
    secs = time.perf_counter() - t0
    fresh = [h for h in filt if not h['linked_elsewhere']]
    by_tgt = Counter(h['tgt'] for h in filt)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(f'# {len(notes)} notes | raw {len(hits)} | filtered {len(filt)} (min-len {min_len}, stop {sorted(stop)}{", never-linked only" if nl else ""}) '
                f'| filtered + target never linked in that note {len(fresh)} | {secs:.2f}s\n')
        f.write('# terms (raw): ' + ', '.join(f'{t}={n}' for t, n in Counter(h['term'].lower() for h in hits).most_common()) + '\n')
        f.write('# top targets (filtered): ' + ', '.join(f'{os.path.basename(t)[:-3]}={n}' for t, n in by_tgt.most_common(10)) + '\n\n')
        for h in sorted(filt, key=lambda h: (h['src'], h['line'])):
            f.write(f"{h['src']}:{h['line']} -> [[{os.path.basename(h['tgt'])[:-3]}]] via \"{h['term']}\"{'' if not h['linked_elsewhere'] else ' (already linked in note)'} | {h['text'][:200]}\n")
    print(f'notes {len(notes)}  raw {len(hits)}  filtered {len(filt)}  filtered+never-linked {len(fresh)}  {secs:.2f}s  -> {out}')
    print('top targets:', by_tgt.most_common(5))
    print('top terms raw:', Counter(h['term'].lower() for h in hits).most_common(15))
    if '--sample' in sys.argv:
        random.seed(int(arg('--seed', 1)))
        for h in random.sample(filt, min(int(arg('--sample', 20)), len(filt))):
            print(f"\n* {h['src']}:{h['line']} -> {os.path.basename(h['tgt'])[:-3]} via \"{h['term']}\" linked_elsewhere={h['linked_elsewhere']}\n  {h['text'][:300]}")
