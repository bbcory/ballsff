INSERT INTO public.badge_catalog (slug, name, description, tier, source, icon, goal, hint, sort_order) VALUES
-- Fantasy: common
('ff_week1','Week One','Win your first matchup of a season.','common','fantasy','trophy',1,'Win a week',10),
('ff_trade','Dealmaker','Complete your first accepted trade.','common','fantasy','swap',1,'Finish a trade',11),
('ff_waiver','Waiver Warrior','Add a player off waivers or free agency.','common','fantasy','plus',1,'Make an add',12),
('ff_full_lineup','Clean Slate','Start a full, healthy lineup for a week.','common','fantasy','check',1,'No empty spots',13),
('ff_draft','On the Clock','Finish a league draft.','common','fantasy','list',1,'Complete a draft',14),
('ff_five_wins','Winning Record','Win five matchups in one season.','common','fantasy','medal',5,'5 wins in a season',15),
-- Fantasy: rare
('ff_100','Century','Score 100 points in a matchup.','rare','fantasy','flame',1,'100 in a week',20),
('ff_perfect_lineup','Perfect Lineup','Start your optimal lineup for a week.','rare','fantasy','star',1,'No points on the bench',21),
('ff_streak3','Three Straight','Win three matchups in a row.','rare','fantasy','zap',1,'3-game win streak',22),
('ff_comeback','Comeback Kid','Win after trailing going into the last game.','rare','fantasy','rewind',1,'Win from behind',23),
-- Fantasy: epic
('ff_division','Division Winner','Finish first in your division.','epic','fantasy','shield',1,'Top your division',30),
('ff_steal','Draft Steal','A last-third pick finishes top 10 at their position.','epic','fantasy','gem',1,'Steal a pick',31),
('ff_150','One Fifty','Score 150 points in a matchup.','epic','fantasy','flame',1,'150 in a week',32),
('ff_month','Perfect Month','Win every matchup in a calendar month.','epic','fantasy','calendar',1,'Undefeated month',33),
-- Fantasy: legendary
('ff_champ','League Champion','Win a league championship.','legendary','fantasy','trophy',1,'Win it all',40),
('ff_undefeated','Untouched','Finish the regular season undefeated.','legendary','fantasy','crown',1,'No losses',41),
('ff_backtoback','Back to Back','Win titles in consecutive seasons.','legendary','fantasy','crown',1,'Repeat',42),
-- Fantasy: iconic
('ff_dynasty','Dynasty','Win three league championships.','iconic','fantasy','crown',3,'3 titles',50),
('ff_perfect_season','Perfect Season','Go undefeated and win the title.','iconic','fantasy','crown',1,'Flawless',51),
-- Scores: common
('sc_follow','Subscribed','Follow your first team or player.','common','scores','heart',1,'Follow anyone',60),
('sc_watch1','Tuned In','Watch a live game in the app.','common','scores','tv',1,'Watch a game',61),
('sc_box','Box Score Diver','Open ten box scores.','common','scores','list',10,'10 box scores',62),
('sc_grades','Grade Checker','Open the BB Score leaders.','common','scores','star',1,'Check the grades',63),
('sc_five','High Five','Follow five different players.','common','scores','users',5,'5 players',64),
-- Scores: rare
('sc_week','Seven Straight','Open the app seven days in a row.','rare','scores','calendar',7,'7-day streak',70),
('sc_overtime','Extra Time','Watch a game that goes to overtime.','rare','scores','clock',1,'Stay for OT',71),
('sc_ten_follows','Deep Roster','Follow ten players.','rare','scores','users',10,'10 players',72),
-- Scores: epic
('sc_month','Thirty Straight','Open the app thirty days in a row.','epic','scores','calendar',30,'30-day streak',80),
('sc_hundred','Hundred Games','Watch a hundred live games.','epic','scores','tv',100,'100 games',81),
-- Scores: legendary
('sc_season','Never Missed','A hundred-day check-in streak.','legendary','scores','flame',100,'100-day streak',90),
-- Predict: common
('pr_first','First Call','Lock in your first pick.','common','predict','target',1,'Make a pick',100),
('pr_first_play','Skin in the Game','Make your first Points Play.','common','predict','coins',1,'Play points',101),
('pr_mini','Game On','Win your first mini game.','common','predict','dice',1,'Win a mini game',102),
('pr_ten','Ten Deep','Grade ten picks.','common','predict','list',10,'10 graded picks',103),
-- Predict: rare
('pr_streak5','Five Hot','Hit five Free Picks in a row.','rare','predict','flame',5,'5 straight',110),
('pr_snap','Quick Snap Perfect','Go four for four in Quick Snap.','rare','predict','zap',1,'Perfect snap',111),
('pr_sixty','Sixty Percent','Hit 60% or better over a full week.','rare','predict','trending',1,'Good week',112),
-- Predict: epic
('pr_streak15','Fifteen Hot','Hit fifteen Free Picks in a row.','epic','predict','flame',15,'15 straight',120),
('pr_gold','Gold Tier','Finish a week in Gold or better.','epic','predict','medal',1,'Gold week',121),
('pr_trivia','Know It All','Go five for five in Hot Take.','epic','predict','brain',1,'Perfect trivia',122),
-- Predict: legendary
('pr_streak30','Thirty Hot','Hit thirty Free Picks in a row.','legendary','predict','flame',30,'30 straight',130),
('pr_number_one','Top of the Board','Finish first on a weekly leaderboard.','legendary','predict','crown',1,'Win a week',131),
-- Predict: iconic
('pr_black','Black Tier','Finish four weeks in the top tier.','iconic','predict','crown',4,'4 Black weeks',140)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.predict_shop_items (slug, name, kind, cost, blurb, payload, sort_order) VALUES
('banner_gridiron','Gridiron','banner',300,'Chalked yard lines.','{"css":"linear-gradient(120deg,#0b3d2e,#123f2c)"}',10),
('banner_hardwood','Hardwood','banner',300,'Polished floor grain.','{"css":"linear-gradient(120deg,#5a3418,#2a180b)"}',11),
('banner_ice','Ice','banner',500,'Cold blue rink haze.','{"css":"linear-gradient(120deg,#0e3a5c,#0a1f34)"}',12),
('banner_neon','Night Game','banner',900,'Stadium lights after dark.','{"css":"linear-gradient(120deg,#1b1035,#3d1d5c)"}',13),
('flair_flame','Flame Flair','flair',600,'A flame next to your picks.','{"icon":"flame"}',20),
('flair_bolt','Bolt Flair','flair',600,'A bolt next to your picks.','{"icon":"zap"}',21),
('flair_crown','Crown Flair','flair',1500,'For people who talk.','{"icon":"crown"}',22),
('lock_slam','Slam Lock','lock_anim',800,'Your pick lands hard.','{"anim":"slam"}',30),
('lock_spark','Spark Lock','lock_anim',800,'Sparks on lock in.','{"anim":"spark"}',31),
('frame_steel','Steel Frame','badge_frame',1000,'Brushed metal badge frame.','{"frame":"steel"}',40),
('frame_gold','Gold Frame','badge_frame',2000,'Gold badge frame.','{"frame":"gold"}',41)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.predict_trivia (question, choices, answer, sport) VALUES
('How many points is a touchdown worth before the extra point?','["3","6","7","8"]',1,'nfl'),
('How many players does a team have on the field in the NFL?','["9","10","11","12"]',2,'nfl'),
('What is the length of an NFL field between goal lines?','["90 yards","100 yards","110 yards","120 yards"]',1,'nfl'),
('How long is an NBA shot clock?','["20 seconds","24 seconds","30 seconds","35 seconds"]',1,'nba'),
('How many points is a shot from behind the arc?','["2","3","4","5"]',1,'nba'),
('How many periods are in a regulation NHL game?','["2","3","4","5"]',1,'nhl'),
('How many innings are in a regulation MLB game?','["7","8","9","10"]',2,'mlb'),
('How many strikes make an out?','["2","3","4","5"]',1,'mlb'),
('How many players are on the ice per team at even strength, including the goalie?','["5","6","7","8"]',1,'nhl'),
('What does a hat trick mean in hockey?','["Three assists","Three goals","Three penalties","Three saves"]',1,'nhl'),
('How many teams make the NFL playoffs?','["12","14","16","18"]',1,'nfl'),
('What is a perfect game in baseball?','["No walks","No hits","No baserunners","No runs"]',2,'mlb'),
('How many fouls before an NBA player fouls out?','["4","5","6","7"]',2,'nba'),
('How many yards must an offense gain for a first down?','["5","10","15","20"]',1,'nfl'),
('How many quarters are in an NBA game?','["2","3","4","5"]',2,'nba')
ON CONFLICT DO NOTHING;
