# Run on GitHub from the top of the checkout: counts this version, then live (origin/main) beside it in the same machine.
F="_off.html _off.tsx _off_draws.ts _off_vite.config.ts"
bun scripts/athlete/_off_draws.ts "$PWD" new 2>&1 | grep -E "^OFF|rror" | head -5
git fetch -q --depth=1 origin main && git worktree add -q --detach /tmp/live FETCH_HEAD || { echo "OFF live could not be fetched"; exit 1; }
ln -s "$PWD/node_modules" /tmp/live/node_modules
for x in $F; do cp "scripts/athlete/$x" /tmp/live/scripts/athlete/; done
cd /tmp/live && bun scripts/athlete/_off_draws.ts /tmp/live live 2>&1 | grep -E "^OFF|rror" | head -5
