"""Draws and measures football chat 2's moves: python two_make.py routes [catches ...]. Only what changed is drawn again (kept
outside the repo, by what the move and the kit say), in two halves side by side at low priority. Then every move is held
against the bar, always all of them."""
import ast, hashlib, importlib, os, pickle, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
CACHE = os.path.abspath(os.path.join(HERE, "../../../../source/football2/cache"))
KIT = ["act.py", "kit.py", "solid.py", "two_kit.py", "quick.py", "phys.py", "../anim/bodymath.py", "../anim/hoops.py"]
read = lambda f: open(os.path.join(HERE, f), encoding="utf8").read()


def keys(group):
    """{move: what it is drawn from, as one short word}"""
    src = read(f"two_{group}.py")
    tree = ast.parse(src)
    own = {f.name: ast.get_source_segment(src, f) for f in tree.body if isinstance(f, ast.FunctionDef) and any(getattr(d, "id", "") == "move" for d in f.decorator_list)}
    # (What a move is called changes nothing in how it is drawn.)
    tree.body = [x for x in tree.body if not (isinstance(x, ast.Assign) and getattr(x.targets[0], "id", "") == "INFO")]
    rest = "\n".join(ast.get_source_segment(src, x) or "" for x in tree.body if not (isinstance(x, ast.FunctionDef) and x.name in own))
    base = "3" + "".join(map(read, KIT)) + rest  # (the number goes up when what is kept changes)
    return {k: hashlib.sha1((base + v).encode()).hexdigest()[:14] for k, v in own.items()}


def path(k, h):
    return os.path.join(CACHE, f"{k}-{h}.pkl")


def work(part, of, groups):
    import bar
    jobs = [(g, k, h) for g in groups for k, h in keys(g).items()]
    todo = [j for j in jobs if not os.path.exists(path(*j[1:]))]
    for i, (g, k, h) in enumerate(todo):
        if i % of != part:
            continue
        m = importlib.import_module("two_" + g).MOVES[k]()
        for x in m if isinstance(m, list) else [m]:
            x["r"] = bar.measure({**x, "n": len(x["q"]), "ball": x.get("ball")})
        with open(path(k, h) + f".{part}", "wb") as o:
            pickle.dump(m, o)
        os.replace(path(k, h) + f".{part}", path(k, h))


def made(group):
    return {k: pickle.load(open(path(k, h), "rb")) for k, h in keys(group).items()}


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if a and a[0] == "-w":
        work(int(a[1]), int(a[2]), a[3:])
        sys.exit()
    os.makedirs(CACHE, exist_ok=True)
    t = time.time()
    low = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0)
    env = {**os.environ, "OPENBLAS_NUM_THREADS": "1", "OMP_NUM_THREADS": "1"}
    ps = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "-w", str(i), "2", *a], creationflags=low, env=env) for i in range(2)]
    assert not any([p.wait() for p in ps]), "a move could not be drawn"
    t1 = time.time()
    import bar
    from two_kit import keep
    for g in a:
        M = made(g)
        keep(M, g)
        bar.report(M, g)
    if "--write" in sys.argv:
        # Into the game's own packs (scripts/athlete/pack.py): nfl-routes and so on.
        sys.path.insert(0, os.path.join(HERE, ".."))
        import pack
        for g in a:
            src = importlib.import_module("two_" + g)
            out = {}
            for k, m in made(g).items():
                men = [{y: x[y] for y in ("q", "h", "c", "path", "loop", "tags") if y in x} | ({"go": x["drawn"]} if "drawn" in x else {}) for x in (m if isinstance(m, list) else [m])]
                men[0].update(like=src.INFO[k][0], name=src.INFO[k][1], ground=k in getattr(src, "GROUND", ()))
                out[k] = men if len(men) > 1 else men[0]
            pack.write("nfl-" + g, out)
    if "--bar" in sys.argv:
        # The catalog's own bar, on what was just written: its moves dealt out to two at once.
        root = os.path.abspath(os.path.join(HERE, "../../.."))
        for g in a:
            ids = list(keys(g))
            ps = [subprocess.Popen(["bun", "scripts/athlete/bar.ts", "nfl-" + g, *ids[i::2]], cwd=root, creationflags=low, stdout=subprocess.PIPE, text=True, encoding="utf8") for i in range(2)]
            print("".join(p.communicate()[0] for p in ps))
    print(f"drawn and measured in {t1 - t:.0f} s, held against each other in {time.time() - t1:.0f} s")
