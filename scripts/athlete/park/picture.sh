#!/bin/bash
# The menu picture for Cory: photographs the players, then the screens. bash ../../heavy.sh bash scripts/athlete/park/picture.sh
echo "park-menu $(git rev-parse --short HEAD) picture"
[ "$1" = screens ] || [ "$1" = players ] || bash scripts/athlete/park/sculpt.sh || exit 1   # (players: sculpted already)
M="you/i_hips/0.5/0.3,you/i_tall/0.5/0.3,you/i_shake/0.5/0.3,you/e_flex/0.45/0.2,slim/i_hips/0.5/0.5,slim/i_tall/0.5/0.4,slim/e_point/0.5/0.4,slim/e_clap/0.4/0.4,slim/e_fist/0.45/0.4,big/i_tall/0.5/-0.3,big/i_bent/0.5/-0.4,big/e_clap/0.4/-0.4,rattlers0/i_bent/0.5/0.4,rattlers2/i_tall/0.5/0,rattlers1/i_hips/0.5/-0.4"
H="slim/i_tall/0.5/0.2/head,big/i_tall/0.5/0.2/head,tall/i_tall/0.5/0.2/head,n3/i_tall/0.5/0.2/head,t0/i_hips/0.5/0.3/top,t1/i_hips/0.5/0.3/top,t2/i_hips/0.5/0.3/top,t3/i_hips/0.5/0.3/top,t4/i_hips/0.5/0.3/top,t5/i_hips/0.5/0.3/top"
[ "$1" = screens ] || S=("park/wear.html?ids=d_wind,bk_sit,run&to=first" "park/wear.html?mug=$M&to=m" "park/wear.html?mug=$H&to=m&w=450&h=600")
timeout 230 bun scripts/athlete/park/shoot.ts "${S[@]}" "park/menu.html?go=1=>1850x0@1.5=>park-menu" "park/menu.html?only=up=>1850x0@1=>up" "park/menu.html?only=wide=>1850x0@1=>wide"
