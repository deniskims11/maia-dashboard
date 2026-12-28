"""Read the brand's real ad names into the dashboard's fields.

Two conventions are live, both split on "|" (sometimes "___", " _ " or double spaces):

  NEW  CODE | Product | AWARENESS | Angle | Hook | ICP | S#-H# | Format | Strategist | Editor | ... [V#] | landing-page
  OLD  CODE | AWARENESS | Hook | Format | Product | Strategist [V#] | landing-page

On the dashboard the CODE (the umbrella problem) is "Angle" and the new convention's angle part is "Sub-angle".
An ad whose own name says neither (a raw file name) takes its tags from its ad set, which carries the same convention.

Labels, people and the list of relaunched ads live in config.json -> naming (kept out of the repo).
"""
import re

COPY = re.compile(r"\s*[-–]\s*Copy(\s*\d+)?\s*", re.I)
AWARE = {"U": "Unaware", "UA": "Unaware", "PBLM": "Problem aware", "SA": "Solution aware", "PA": "Product aware",
         "MA": "Most aware", "PCTA": "PCTA"}
PRODUCT = re.compile(r"cacao|haskap", re.I)
BATCH = re.compile(r"^S(\d+)(?:\s*-?\s*H(\d+))?$", re.I)
SLUG = re.compile(r"^(?:ps|psp|pdp|shocking-discovery)(?:-[\w-]+)?$", re.I)
FORMAT = re.compile(r"^(?:AI|VSL|UGC|Native Ads?|Static Ads?|Founder|Skit|Montage|Yapper|3RW)\b", re.I)
IN_TITLE = re.compile(r"\b(?:AI (?:Pixar Song|Song|Drama|VSL|Authority|UGC|Voice ?over|Animation|Mini Movie)|Yapper)\b", re.I)
VERSION = re.compile(r"(?:^|[\[\s_|-])V\s?(\d{1,2})\b", re.I)
HOOKNO = re.compile(r"\bH(?:ook)?[\s_]*(\d{1,2})(?!\d)", re.I)
NONE = {"", "none", "na", "n/a", "x", "-", "null", "?", "unknown", "tba", "post", "copy", "mp4"}
SRC = {"name": "Ad name", "adset": "Ad set name (the ad is a raw file name)"}
CFG = {}


def configure(cfg):
    CFG.clear()
    CFG.update(cfg.get("naming") or {})


def clean(name):
    return re.sub(r"\s+", " ", COPY.sub(" ", name or "")).strip(" -")


def value(field, v):
    v = re.sub(r"\s+", " ", (v or "").replace("_", " ")).strip(" .-")
    if v.lower() in NONE or re.fullmatch(r"\[.*\]", v):
        return None
    return ((CFG.get("labels") or {}).get(field) or {}).get(v.lower(), v)


def split(s):
    s = re.sub(r"^\s*(?:\[[^\]]*\]\s*)+", "", s or "")
    if "___" in s:
        s = s.replace("___", "|")
    elif re.search(r"\s_|_\s", s):
        s = re.sub(r"\s+_\s*|_\s+", "|", s)
    if not re.search(r"^[^|]*\|[^|]*\|[^|]*\|", s):     # "BP  Cacao  U ... | landing-page"
        s = re.sub(r"[ \t]{2,}", "|", s)
    p = [re.sub(r"\s+", " ", x).strip() for x in s.split("|")]
    while p and (not p[0] or re.fullmatch(r"(?:V|H|Hook ?)\d+", p[0], re.I)):
        p.pop(0)
    return p


def person(s):
    for k, label in (CFG.get("strategists") or {}).items():
        if re.match(rf"{re.escape(k)}(?![A-Za-z])", s, re.I):
            return label
    return None


def key(code, hook):
    """The same concept again, whatever its version, hook number or account."""
    return re.sub(r"\W+", "", f"{code or ''}{hook or ''}".lower())


def hook_title(h):
    """'Hook Title - Topic - AI Song - H1' -> 'Hook Title'"""
    h = re.sub(r"\s*-?\s*\bH(?:ook)?\s*\d+\s*$", "", h, flags=re.I)
    return h.split(" - ")[0].strip()


def read(s):
    """One ad or ad set name -> tags, or {} when it doesn't follow either convention."""
    p = split(s)
    ai = next((i for i, x in enumerate(p[:4]) if x.upper() in AWARE), None)
    if not ai or ai + 1 >= len(p):
        return {}
    code_part = p[0]
    code = re.match(r"(?:OLD\s+v?\d*\s*-\s*)?([A-Za-z]+)", code_part, re.I)
    if not code:
        return {}
    num = re.search(r"(?:-\s*|#)(\d{2,5})\s*$", code_part)
    t = {"angle": value("angle", code.group(1)), "awareness_stage": AWARE[p[ai].upper()]}
    rest = p[ai + 1:]
    prod = next((x for x in p[1:ai] + rest if PRODUCT.search(x) and len(x) < 22), "")
    if prod:
        t["product"] = "Haskap" if re.search("haskap", prod, re.I) else "Cacao"
    who = next((i for i, x in enumerate(rest) if i and person(x)), None)
    if who is not None:
        t["strategist"] = person(rest[who])
    fi = next((i for i, x in enumerate(rest) if i and FORMAT.match(x.replace("_", " ")) and len(x) < 24 and not re.match(r"AI Editor", x, re.I)), None)
    if fi is not None:
        t["format"] = value("format", rest[fi])
    if ai >= 2 and PRODUCT.search(p[1]):                  # new convention
        t["sub_angle"] = value("sub_angle", rest[0])
        hook = rest[1] if len(rest) > 1 else ""
        bi = next((i for i, x in enumerate(rest) if BATCH.match(x)), None)
        if len(rest) > 2 and bi != 2 and fi != 2:
            t["icp"] = value("icp", re.sub(r"^(Wom[ae]n|M[ae]n)\b", lambda m: "Women" if m.group(1)[0] in "Ww" else "Men", rest[2], flags=re.I))
        if bi is not None:
            b = BATCH.match(rest[bi])
            if int(b.group(1)) > 1:                       # S1 is the placeholder most strategists leave in
                t["creative_no"] = " ".join(x for x in (t.get("strategist"), "S" + b.group(1)) if x)
        if who is not None and len(rest) > who + 1 and not SLUG.match(rest[who + 1]):
            t["editor"] = value("editor", re.sub(r"\s*(Hook\s*\d+)?$", "", rest[who + 1].replace("_", " ")))
    else:                                                 # old convention
        hook = rest[0]
        if num:
            t["creative_no"] = "#" + num.group(1)
        inside = IN_TITLE.search(hook)
        if inside and (fi is None or rest[fi].strip().upper() == "AI"):
            t["format"] = value("format", inside.group(0))
    t["hook"] = value("hook", hook_title(hook))
    t["creative_key"] = key(code.group(1), t["hook"]) + "|" + (t.get("product") or "")
    return {k: v for k, v in t.items() if v} if t.get("hook") else {}


def parse(name, adset="", campaign=""):
    own, group = read(name), read(adset)
    t = dict(own or group)
    if own:                                               # gaps only, and only from an ad set about the same concept
        if group.get("creative_key") == own.get("creative_key"):
            for k, v in group.items():
                t.setdefault(k, v)
    if t.get("strategist") and re.fullmatch(r"S\d+", t.get("creative_no", "")):   # owner came from the ad set
        t["creative_no"] = f"{t['strategist']} {t['creative_no']}"
    out = {"display": clean(name), "structured": bool(t), **t}
    if t:
        out["script"] = SRC["name" if own else "adset"]
    if not out.get("product"):
        m = PRODUCT.search(campaign or "")
        if m:
            out["product"] = m.group(0).title()
    v = [m for m in VERSION.findall(re.sub(r"\|\s*post.*$", "", name or ""))]
    if v:
        out["version"] = "V" + str(int(v[-1]))
    pol = re.match(r"\s*\[(Paused[^\]]*)\]", name or "", re.I)
    if pol:
        out["batch"] = pol.group(1)
    old = (CFG.get("relaunched") or {}).get((t.get("creative_key") or "").split("|")[0])
    if old is not None:
        out["relaunch"] = True
        if old:
            out.setdefault("sub_angle", old)              # our own November tagging of the same ad
    return {k: v for k, v in out.items() if v not in (None, "")}


def slug(name):
    """Landing page written at the end of the ad name."""
    hits = [x for x in (s.strip() for s in (name or "").split("|")[1:]) if SLUG.match(x)]
    return hits[-1].lower() if hits else None


def delivery(name):
    return {}


def resolve(groups):
    """groups: ads that are the same video or image, each with "tags" (parse) and "total_n" (spend). One tags dict per
    group: the biggest spender that follows the convention wins, the others fill gaps."""
    out = []
    for g in groups:
        rows = sorted(g, key=lambda a: (not a["tags"].get("structured"), a["tags"].get("script") != SRC["name"], -a["total_n"]))
        tags = dict(rows[0]["tags"])
        for a in rows[1:]:
            if a["tags"].get("creative_key") == tags.get("creative_key"):
                for k, v in a["tags"].items():
                    tags.setdefault(k, v)
        out.append(tags)
    return out
