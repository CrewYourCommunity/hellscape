#!/bin/sh
# Every beach and difficulty, both players, two at a time
for b in 1 2 3; do for d in normal hard; do for p in newcomer sensible; do echo "$b $d $p ${1:-24}"; done; done; done | xargs -P 2 -L1 gjs balance.js | sort
