"""Draws and measures football chat 2's moves: python two_make.py routes [catches ...]. Only what changed is drawn again (kept
outside the repo, by what the move and the kit say), in two halves side by side at low priority. Then every move is held
against the bar, always all of them."""
import ast, hashlib, importlib, os, pickle, subprocess, sys, tempfile, time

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
    base = "3" + "".join(map(read, KIT)) + (read({"coverage": "two_catches.py", "pregame": "two_cheer.py", "park": "two_catches.py", "duel": "two_routes.py", "wild": "two_park.py", "air": "two_catches.py", "land": "two_air.py", "dive": "two_catches.py", "cut": "two_routes.py", "high": "two_air.py"}[group]) if group in ("coverage", "pregame", "park", "duel", "air", "land", "dive", "cut", "high", "wild") else "") + (read("pk_qb.py") if group == "park" else read("two_catches.py") if group == "duel" else "") + rest  # (the number goes up when what is kept changes)
    return {k: hashlib.sha1((base + v).encode()).hexdigest()[:14] for k, v in own.items()}


# What a move measures is kept by itself: a new way of measuring draws nothing again.
RULE = hashlib.sha1((read("bar.py").split("def fails(")[0] + read("solid.py")).encode()).hexdigest()[:8]


def path(k, h):
    return os.path.join(CACHE, f"{k}-{h}.pkl")


def work(part, of, groups):
    import bar
    jobs = [(g, k, h) for g in groups for k, h in keys(g).items()]
    new = lambda p: not os.path.exists(p)

    def put(p, x):
        with open(p + f".{part}", "wb") as o:
            pickle.dump(x, o)
        os.replace(p + f".{part}", p)

    # (Drawing is what takes the time: dealt out by what there is to draw, or one of the two ends up with all of it.)
    todo = sorted((j for j in jobs if new(path(*j[1:])) or new(path(*j[1:]) + RULE)), key=lambda j: not new(path(*j[1:])))
    for g, k, h in todo[part::of]:
        p = path(k, h)
        m = importlib.import_module("two_" + g).MOVES[k]() if new(p) else pickle.load(open(p, "rb"))
        if new(p):
            put(p, m)
        put(p + RULE, [bar.measure({**x, "n": len(x["q"]), "ball": x.get("ball")}) for x in (m if isinstance(m, list) else [m])])


def made(group):
    out = {}
    for k, h in keys(group).items():
        m = pickle.load(open(path(k, h), "rb"))
        for x, r in zip(m if isinstance(m, list) else [m], pickle.load(open(path(k, h) + RULE, "rb"))):
            x["r"] = r
        out[k] = m
    return out


def write(g):
    """Into the game's own pack (scripts/athlete/pack.py): nfl-routes and so on."""
    sys.path.insert(0, os.path.join(HERE, ".."))
    import pack
    src = importlib.import_module("two_" + g)
    out = {}
    for k, m in made(g).items():
        men = [{y: x[y] for y in ("q", "h", "c", "path", "loop", "tags") if y in x} | ({"go": x["drawn"]} if "drawn" in x else {}) for x in (m if isinstance(m, list) else [m])]
        men[0].update(like=src.INFO[k][0], name=src.INFO[k][1], ground=k in getattr(src, "GROUND", ()))
        out[k] = men if len(men) > 1 else men[0]
    pack.write("nfl-" + g, out)


def report(g):
    import bar
    from two_kit import keep
    M = made(g)
    keep(M, g)
    bar.report(M, g)


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if a and a[0] == "-w":
        work(int(a[1]), int(a[2]), a[3:])
        sys.exit()
    if a and a[0] == "-one":
        getattr(sys.modules[__name__], a[1])(a[2])
        sys.exit()
    os.makedirs(CACHE, exist_ok=True)
    low = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0)
    env = {**os.environ, "OPENBLAS_NUM_THREADS": "1", "OMP_NUM_THREADS": "1", "PYTHONIOENCODING": "utf8"}
    me = [sys.executable, os.path.abspath(__file__)]

    def two(jobs):
        """Runs them two at a time; what each said, in order."""
        said, run = [], []
        for j in jobs:
            while len([p for p in run if p.poll() is None]) > 1:
                time.sleep(0.02)
            f = tempfile.TemporaryFile("w+", encoding="utf8")
            run.append(subprocess.Popen(me + j, stdout=f, stderr=subprocess.STDOUT, creationflags=low, env=env))
            said.append(f)
        bad = [p.wait() for p in run]
        for f in said:
            f.seek(0)
            print(f.read(), end="")
        return not any(bad)

    t = time.time()
    assert two([["-w", str(i), "2", *a] for i in range(2)]), "a move could not be drawn"
    t1 = time.time()
    # (A pack that can't be written doesn't keep the rest from being looked at.)
    fine = two([["-one", "report", g] for g in a] + ([["-one", "write", g] for g in a] if "--write" in sys.argv else []))
    if any(x.startswith("--bar") for x in sys.argv):
        # The catalog's own bar, on what was just written: its moves dealt out to two at once.
        root = os.path.abspath(os.path.join(HERE, "../../.."))
        for g in a:
            pick = next((x[6:].split(",") for x in sys.argv if x.startswith("--bar=")), None)
            ids = [k for k in keys(g) if not pick or k in pick]
            ps = [subprocess.Popen(["bun", "scripts/athlete/bar.ts", "nfl-" + g, *ids[i::2]], cwd=root, creationflags=low, stdout=subprocess.PIPE, text=True, encoding="utf8") for i in range(min(2, len(ids)))]  # (with no names it would do the whole pack)
            said = [x for p in ps for x in p.communicate()[0].splitlines() if x[:4] in ("PASS", "FAIL")]
            print("\n".join(x for x in said if x[:4] == "FAIL"))
            print(f"the catalog's bar, nfl-{g}: {sum(x[:4] == 'PASS' for x in said)} of {len(said)} pass\n")
    assert fine, "something could not be written"
    print(f"drawn and measured in {t1 - t:.0f} s, held against each other and written in {time.time() - t1:.0f} s")
