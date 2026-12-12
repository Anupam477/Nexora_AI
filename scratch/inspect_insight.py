import pathlib

t = pathlib.Path("frontend/node_modules/next/dist/compiled/next-devtools/index.js").read_text(
    encoding="utf-8", errors="ignore"
)
needle = 'function Q(e){if(Y(e)||X(e))return!0;'
pos = t.find(needle)
print(t[max(0, pos - 1800) : pos + 350])
