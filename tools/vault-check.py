"""Read-only vault lint. Usage: python -I vault-check.py <vault> [memory_dir] [--self-test]"""
import os, re, sys, json, datetime
from collections import defaultdict, Counter

LINK = re.compile(r'(!?)\[\[([^\]\|#^]*)(#\^?[^\]\|]*)?(\|[^\]]*)?\]\]')
FENCE = re.compile(r'```.*?```', re.S)
INLINE = re.compile(r'`[^`\n]*`')
REQ = ['type', 'project', 'status', 'updated']
TODAY = datetime.date.today()


def strip_code(s):
    return INLINE.sub('', FENCE.sub('', s))


def frontmatter(s):
    if not s.startswith('---'):
        return None
    end = s.find('\n---', 3)
    if end < 0:
        return 'UNCLOSED'
    fm = {}
    for line in s[3:end].splitlines():
        m = re.match(r'^([A-Za-z_][\w-]*):\s*(.*)$', line)
        if m:
            fm[m.group(1)] = m.group(2).strip().strip('"\'')
    return fm


def headings(s):
    return {re.sub(r'\s+', ' ', h.strip().lower()) for h in re.findall(r'^#{1,6}\s+(.+?)\s*#*\s*$', s, re.M)}


def run(vault, memdir):
    out = defaultdict(list)
    notes, files = {}, {}
    for root, dirs, fs in os.walk(vault):
        dirs[:] = [d for d in dirs if d not in ('.obsidian', 'Archive', '.trash')]
        for f in fs:
            p = os.path.join(root, f)
            rel = os.path.relpath(p, vault).replace('\\', '/')
            files.setdefault(f.lower(), []).append(rel)
            if f.endswith('.md'):
                notes[rel] = open(p, encoding='utf-8', errors='replace').read()
    by_name = defaultdict(list)
    for rel in notes:
        by_name[os.path.basename(rel)[:-3].lower()].append(rel)
    for n, rels in by_name.items():
        if len(rels) > 1:
            out['duplicate_names'].append(f'{n}: {rels}')
    incoming = defaultdict(set)

    def resolve(target):
        t = target.strip().replace('\\', '/')
        if not t:
            return 'SELF'
        tl = t.lower()
        for rel in notes:
            if rel.lower() in (tl, tl + '.md'):
                return rel
        base = os.path.basename(tl)
        if base.endswith('.md'):
            base = base[:-3]
        if base in by_name:
            return by_name[base][0]
        if os.path.basename(tl) in files:
            return files[os.path.basename(tl)][0]
        return None

    for rel, s in notes.items():
        body = strip_code(s)
        fm = frontmatter(s)
        if fm is None:
            out['no_frontmatter'].append(rel)
        elif fm == 'UNCLOSED':
            out['frontmatter_unclosed'].append(rel)
        else:
            miss = [k for k in REQ if k not in fm or fm[k] == '']
            if miss:
                out['frontmatter_missing'].append(f'{rel}: {miss}')
            u = fm.get('updated', '')
            if u:
                try:
                    d = datetime.date.fromisoformat(u[:10])
                    if d > TODAY:
                        out['updated_in_future'].append(f'{rel}: {u}')
                    if (TODAY - d).days > 14 and fm.get('status', '').lower() in ('active', 'current', 'in-progress', 'in progress'):
                        out['active_but_old'].append(f'{rel}: status={fm.get("status")} updated={u}')
                except ValueError:
                    out['updated_bad_date'].append(f'{rel}: {u}')
            for k in ('type', 'status'):
                if k in fm:
                    out[f'values_{k}'].append(fm[k])
        if s.count('```') % 2:
            out['unbalanced_code_fence'].append(rel)
        for m in re.finditer(r'\]\((?!https?:|mailto:|#)([^)]+\.md)\)', body):
            out['md_link_to_note'].append(f'{rel}: {m.group(1)}')
        if len(s.strip()) < 200:
            out['near_empty'].append(f'{rel}: {len(s.strip())} chars')
        for m in LINK.finditer(body):
            emb, tgt, sub = m.group(1), m.group(2), m.group(3)
            r = resolve(tgt)
            if r is None:
                out['broken_link'].append(f'{rel}: {emb}[[{tgt}{sub or ""}]]')
                continue
            if r == 'SELF':
                r = rel
            if r != rel:
                incoming[r].add(rel)
            if sub and sub.startswith('#') and not sub.startswith('#^') and r.endswith('.md'):
                h = re.sub(r'\s+', ' ', sub[1:].strip().lower())
                if h and h not in headings(notes[r]):
                    out['broken_heading_link'].append(f'{rel}: [[{tgt}{sub}]]')
    index = next((r for r in notes if os.path.basename(r) == '00 Index.md'), None)
    idx_links = {resolve(m.group(2)) for m in LINK.finditer(notes.get(index, ''))} if index else set()

    # canvas (before orphans, so board links count as incoming)
    hubs = {x for x in notes if x.startswith('Projects/') and os.path.basename(os.path.dirname(x)) == os.path.basename(x)[:-3]}
    for fl, rels in files.items():
        for r in rels:
            if not r.endswith('.canvas'):
                continue
            try:
                c = json.load(open(os.path.join(vault, r), encoding='utf-8'))
            except Exception as e:
                out['canvas_invalid'].append(f'{r}: {e}')
                continue
            nodes, edges = c.get('nodes', []), c.get('edges', [])
            ids = [n['id'] for n in nodes] + [e['id'] for e in edges]
            if len(ids) != len(set(ids)):
                out['canvas_dup_id'].append(r)
            nid = {n['id'] for n in nodes}
            for e in edges:
                if e['fromNode'] not in nid or e['toNode'] not in nid:
                    out['canvas_dangling_edge'].append(f'{r}: {e["id"]}')
            on_board = set()
            for n in nodes:
                if n.get('type') == 'file':
                    if not os.path.exists(os.path.join(vault, n['file'])):
                        out['canvas_missing_file'].append(f'{r}: {n["file"]}')
                    on_board.add(n['file'])
                    incoming[n['file']].add(r)
                if n.get('type') == 'text':
                    if '\\n' in n.get('text', ''):
                        out['canvas_literal_backslash_n'].append(f'{r}: {n["id"]}')
                    for m in LINK.finditer(n.get('text', '')):
                        x = resolve(m.group(2))
                        if x is None:
                            out['canvas_broken_link'].append(f'{r}: [[{m.group(2)}]]')
                        else:
                            on_board.add(x)
                            incoming[x].add(r)
            out['canvas_summary'].append(f'{r}: {len(nodes)} nodes, {len(edges)} edges')
            for h in sorted(hubs - on_board) if r == 'Projects Board.canvas' else []:  # only the main board lists every project
                out['project_hub_not_on_board'].append(f'{r}: {h}')

    all_text = '\n'.join(notes.values())
    for rel in notes:
        d = os.path.dirname(rel)
        if rel != index and not incoming[rel]:
            out['orphan_no_incoming'].append(rel)
        if rel in hubs and rel not in idx_links:
            out['hub_not_in_index'].append(rel)
        if d == 'Reference' and rel not in idx_links:
            out['reference_not_in_index'].append(rel)
        if '/' not in rel and rel != index:
            out['loose_root_note'].append(rel)
    for fl, rels in files.items():
        for r in rels:
            if r.startswith('Attachments/') and os.path.basename(r) not in all_text:
                out['unused_attachment'].append(r)
            if '/' not in r and not r.endswith(('.md', '.canvas', '.base')):
                out['loose_root_file'].append(r)

    if memdir and os.path.isfile(os.path.join(memdir, 'MEMORY.md')):
        mi = open(os.path.join(memdir, 'MEMORY.md'), encoding='utf-8', errors='replace').read()
        if re.search('â€|Ã', mi):
            out['memory_mojibake'].append(f'MEMORY.md: {len(re.findall("â€", mi))} garbled dashes')
        ptrs = re.findall(r'\]\(([^)]+\.md)\)', mi)
        mfiles = [f for f in os.listdir(memdir) if f.endswith('.md') and f != 'MEMORY.md']
        names = {}
        for f in mfiles:
            t = open(os.path.join(memdir, f), encoding='utf-8', errors='replace').read()
            m = re.search(r'^name:\s*(.+)$', t, re.M)
            if m:
                names[m.group(1).strip()] = f
            if not t.startswith('---') or 'name:' not in t or 'description:' not in t:
                out['memory_bad_frontmatter'].append(f)
        for p in ptrs:
            if not os.path.exists(os.path.join(memdir, p)):
                out['memory_pointer_missing_file'].append(p)
        for f in mfiles:
            if f not in ptrs:
                out['memory_file_not_in_index'].append(f)
            t = open(os.path.join(memdir, f), encoding='utf-8', errors='replace').read()
            for m in LINK.finditer(t):
                tgt = m.group(2).strip()
                if tgt not in names and tgt.lower() not in by_name:
                    out['memory_link_unresolved'].append(f'{f}: [[{tgt}]]')
        out['memory_summary'].append(f'{len(mfiles)} memory files, {len(ptrs)} index lines, MEMORY.md {len(mi.splitlines())} lines')
    out['vault_summary'].append(f'{len(notes)} notes')
    return out


def self_test():
    import tempfile
    d = tempfile.mkdtemp()
    os.makedirs(os.path.join(d, 'Projects', 'A'))
    open(os.path.join(d, '00 Index.md'), 'w').write('---\ntype: index\nproject: x\nstatus: current\nupdated: 2026-11-01\n---\n[[A]] [[Nope]]' + 'x' * 200)
    open(os.path.join(d, 'Projects', 'A', 'A.md'), 'w').write('---\ntype: hub\n---\n[[00 Index#Missing]] `[[InCode]]`' + 'x' * 200)
    o = run(d, None)
    assert any('Nope' in x for x in o['broken_link']), o['broken_link']
    assert not any('InCode' in x for x in o['broken_link'])
    assert any('Missing' in x for x in o['broken_heading_link'])
    assert any('A.md' in x for x in o['frontmatter_missing'])
    print('self-test ok')


if __name__ == '__main__':
    if '--self-test' in sys.argv:
        self_test()
        sys.exit()
    o = run(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    for k in sorted(o):
        v = o[k]
        if k.startswith('values_'):
            print(f'## {k}: {dict(Counter(v).most_common())}')
        else:
            print(f'## {k} ({len(v)})')
            for x in v[:60]:
                print('  -', x)
