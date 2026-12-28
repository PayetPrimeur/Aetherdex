npx esbuild main.js --bundle --minify --format=esm --outfile=out.js --log-level=warning --target=es2022 --loader:.bin=binary --loader:.webp=dataurl --loader:.bin=binary --loader:.png=dataurl && python3 - <<'P'
h=open('page.html').read(); c=open('out.js').read().replace('</script','<\\/script'); open('index.html','w').write(h.replace('/*CODE*/',c)); print(len(h)+len(c))
P
