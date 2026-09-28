insert into public.badge_catalog (slug,name,description,tier,source,icon,goal,hint,active) values
('ff_trade5','Trade Machine','Complete five accepted trades.','rare','fantasy','swap',5,'5 trades',true),
('ff_waiver25','Waiver Hawk','Make 25 roster moves.','rare','fantasy','plus',25,'25 moves',true),
('ff_ten_wins','Double Digits','Win ten matchups.','epic','fantasy','medal',10,'10 wins',true),
('sc_watch25','Regular','Follow 25 games live.','rare','scores','tv',25,'25 games',true),
('sc_twenty_follows','Superfan','Follow 20 teams or players.','epic','scores','users',20,'20 follows',true)
on conflict (slug) do nothing;