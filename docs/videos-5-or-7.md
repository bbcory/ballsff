# TikTok: 5 or 7 a day (rule written before the trial, Jan 1 2027)

Question: does posting 7 videos a day instead of 5 hurt? Nobody knows now. 5 stays unless the trial passes.

**How it runs** (28 days, started on the Post Agent admin page):
weeks 1 and 3 post 5 a day, weeks 2 and 4 post 7. Both kinds see every weekday.

**What is compared**, each video read 3 days after it went out:
- the middle (median) views per video
- the middle average seconds watched per video
- the middle total views per day (all of that day's videos together)

**What ends it early:** once both kinds have at least 5 read days, if a video on 7-days gets under **70 %** of the
views of a video on 5-days, the trial stops and it is 5 a day again.

**What decides it at the end:** 7 is better only if all three hold, each with at least 10 read days per kind:
1. views per video at least **90 %** of the 5-day figure
2. seconds watched at least **90 %**
3. total views per day at least **110 %**

Otherwise 5. The app shows the verdict; switching to 7 for good stays a person's choice.

**What this cannot show:** follower growth (Buffer doesn't give it per post), anything smaller than large
differences (two weeks of each, and one video that takes off moves a lot), or effects that take longer than a month.

The numbers live in `src/lib/post-agent-schedule.ts` (`trialVerdict`); change them only before a trial starts.
