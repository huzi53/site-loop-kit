"""Read-only vault lint. Usage: python -I vault-check.py <vault> [memory_dir] [--self-test]"""
import os, re, sys, json, datetime
from collections import defaultdict, Counter

LINK = re.compile(r'(!?)\[\[([^\]\|#^\\]*)(#\^?[^\]\|\\]*)?(\\?\|[^\]]*)?\]\]')  # \| = a link inside a table
FENCE = re.compile(r'```.*?```', re.S)
INLINE = re.compile(r'`[^`\n]*`')
REQ = ['type', 'project', 'status', 'updated', 'summary']
# same lists as the vault's AGENTS.md: change both together
TYPES = {'index', 'hub', 'decisions', 'open-questions', 'research', 'plan', 'pitch', 'topic', 'reference', 'meeting', 'log'}
STATUSES = {'current', 'draft', 'prototype', 'paused', 'stopped', 'done', 'raw', 'superseded', 'archived'}
SKIP = ('Reference/Templates/', 'CLAUDE.md')  # placeholders, and the one-line pointer to AGENTS.md
MAX_SUMMARY, MAX_INDEX, MAX_HUB = 220, 1800 * 4, 6500 * 4  # characters; about 4 per token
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
        dirs[:] = [d for d in dirs if d not in ('.obsidian', '.trash') and (d != 'Archive' or root == vault)]
        for f in fs:
            p = os.path.join(root, f)
            rel = os.path.relpath(p, vault).replace('\\', '/')
            files.setdefault(f.lower(), []).append(rel)
            if f.endswith('.md'):
                if not rel.startswith(SKIP):
                    notes[rel] = open(p, encoding='utf-8-sig', errors='replace').read()
    by_name = defaultdict(list)
    for rel in notes:
        if rel.startswith('Archive/'):  # a raw original never stands in for the live note of the same name
            continue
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
        for f in (os.path.basename(tl), base + '.md'):  # attachments, and notes on the SKIP list
            if f in files:
                return files[f][0]
        return None

    for rel, s in notes.items():
        if rel.startswith('Archive/'):  # raw originals: can be linked to, but not checked
            continue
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
                    if (TODAY - d).days > 30 and fm.get('type') == 'hub' and fm.get('status') == 'current':
                        out['current_hub_but_old'].append(f'{rel}: status={fm.get("status")} updated={u}')
                except ValueError:
                    out['updated_bad_date'].append(f'{rel}: {u}')
            for k, ok in (('type', TYPES), ('status', STATUSES)):
                if k in fm:
                    out[f'values_{k}'].append(fm[k])
                    if fm[k] not in ok:
                        out[f'{k}_not_on_list'].append(f'{rel}: {fm[k]}')
            if fm.get('project') and not re.fullmatch(r'[a-z0-9-]+', fm['project']):
                out['project_not_a_slug'].append(f'{rel}: {fm["project"]}')
            if len(fm.get('summary', '')) > MAX_SUMMARY:
                out['summary_too_long'].append(f'{rel}: {len(fm["summary"])} characters')
        if s.count('```') % 2:
            out['unbalanced_code_fence'].append(rel)
        for m in re.finditer(r'\]\((?!https?:|mailto:|#)([^)]+\.md)\)', body):
            out['md_link_to_note'].append(f'{rel}: {m.group(1)}')
        if len(s.strip()) < 200:
            out['near_empty'].append(f'{rel}: {len(s.strip())} chars')
        for m in LINK.finditer(body):
            out['count_links'].append(rel)
            emb, tgt, sub = m.group(1), m.group(2), m.group(3)
            r = resolve(tgt)
            if r is None:
                out['broken_link'].append(f'{rel}: {emb}[[{tgt}{sub or ""}]]')
                continue
            if r == 'SELF':
                r = rel
            if r != rel:
                incoming[r].add(rel)
            if sub and sub.startswith('#') and not sub.startswith('#^') and r in notes:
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

    if len(notes.get(index, '')) > MAX_INDEX:
        out['index_too_long'].append(f'{len(notes[index]) // 4} tokens')
    for h in sorted(hubs):
        if len(notes[h]) > MAX_HUB:
            out['hub_too_long'].append(f'{h}: {len(notes[h]) // 4} tokens')
        m = re.search(r'\[\[' + re.escape(os.path.basename(h)[:-3]) + r'\]\]: ([a-z]+)', notes.get(index, ''))
        fm = frontmatter(notes[h])
        if m and m[1] in STATUSES and isinstance(fm, dict) and m[1] != fm.get('status'):
            out['index_status_differs_from_hub'].append(f'{h}: Index says {m[1]}, hub says {fm.get("status")}')
    all_text = '\n'.join(notes.values())
    for rel in notes:
        d = os.path.dirname(rel)
        if rel != index and not incoming[rel] and not rel.startswith(('Archive/', 'Reference/Work Log/')):  # the log hook adds months unlinked
            out['orphan_no_incoming'].append(rel)
        if rel in hubs and rel not in idx_links:
            out['hub_not_in_index'].append(rel)
        if d == 'Reference' and rel not in idx_links:
            out['reference_not_in_index'].append(rel)
        if '/' not in rel and rel not in (index, 'AGENTS.md'):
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
            for m in LINK.finditer(strip_code(t)):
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
    open(os.path.join(d, '00 Index.md'), 'w').write('---\ntype: index\nproject: x\nstatus: current\nupdated: 2026-11-01\n---\n[[A]]: paused [[Nope]] [[Template Hub#Notes]]' + 'x' * 200)
    open(os.path.join(d, 'Projects', 'A', 'A.md'), 'w').write('---\ntype: hub\nstatus: live\n---\n[[00 Index#Missing]] `[[InCode]]`' + 'x' * 200)
    for p in ('Archive/raw.md', 'Archive/A.md', 'Projects/A/Archive/raw.md', 'Reference/Templates/Template Hub.md'):
        os.makedirs(os.path.dirname(os.path.join(d, p)), exist_ok=True)
        open(os.path.join(d, p), 'w').write('# raw')
    o = run(d, None)
    assert not o['duplicate_names'] and not o['orphan_no_incoming'], dict(o)
    assert not any('raw.md' in x or 'Template' in x for v in o.values() for x in v), dict(o)
    assert any('Nope' in x for x in o['broken_link']), o['broken_link']
    assert not any('InCode' in x for x in o['broken_link'])
    assert any('Missing' in x for x in o['broken_heading_link'])
    assert any('A.md' in x for x in o['frontmatter_missing'])
    assert o['status_not_on_list'] and o['index_status_differs_from_hub'], dict(o)
    assert LINK.search(r'| [[A\|x]] |').group(2) == 'A'
    print('self-test ok')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')  # piped output on Windows can't print every character
    if '--self-test' in sys.argv:
        self_test()
        sys.exit()
    if not os.path.isdir(sys.argv[1]):
        sys.exit(f'No such folder: {sys.argv[1]}')
    o = run(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    for k in sorted(o):
        v = o[k]
        if k == 'count_links':
            print(f'## links checked: {len(v)}')
        elif k.startswith('values_'):
            print(f'## {k}: {dict(Counter(v).most_common())}')
        else:
            print(f'## {k} ({len(v)})')
            for x in v[:60]:
                print('  -', x)
