CREATE TABLE public.lab_ros_snapshots (
  season int NOT NULL,
  week int NOT NULL,
  scoring_key text NOT NULL,
  ranks jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, week, scoring_key)
);
GRANT SELECT ON public.lab_ros_snapshots TO authenticated;
GRANT ALL ON public.lab_ros_snapshots TO service_role;
ALTER TABLE public.lab_ros_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read ROS snapshots" ON public.lab_ros_snapshots FOR SELECT TO authenticated USING (true);