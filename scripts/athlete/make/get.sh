cd /tmp/ath/cmu
for c in "$@"; do s=${c%%_*}; p=$(printf "%03d" $((10#$s))); f=$(git ls-tree -r --name-only HEAD | grep -E "/${c}\.bvh$" | head -1); [ -n "$f" ] && git show HEAD:$f > /tmp/ath/bvh/$c.bvh && echo ok $c; done
