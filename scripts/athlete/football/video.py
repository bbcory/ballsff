"""Pictures to a clip: blender -b --python video.py -- <folder under source/football/shots>[+<another beside it>] <out.mp4> [loop]
Everything stays in BB Players/animations/source/football."""
import os, sys
import bpy

a = sys.argv[sys.argv.index("--") + 1 :]
root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../../source/football"))
S = bpy.context.scene
S.sequence_editor_create()
E = S.sequence_editor
strips = E.strips if hasattr(E, "strips") else E.sequences
dirs = a[0].split("+")
files = [sorted(f for f in os.listdir(os.path.join(root, "shots", d)) if f.endswith(".png")) for d in dirs]
n = min(map(len, files))
if len(a) > 2:  # "loop": twice at real speed, then once at half speed
    files = [f[:n] * 2 + [x for x in f[:n] for _ in (0, 1)] for f in files]
    n = len(files[0])
img = bpy.data.images.load(os.path.join(root, "shots", dirs[0], files[0][0]))
w, h = img.size
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = (w * len(dirs)) // 2 * 2, h // 2 * 2, 100
S.render.fps, S.frame_start, S.frame_end = 30, 1, n
S.view_settings.view_transform = "Standard"
for i, d in enumerate(dirs):
    s = strips.new_image(f"s{i}", os.path.join(root, "shots", d, files[i][0]), i * 2 + 1, 1)
    for f in files[i][1:n]:
        s.elements.append(f)
    s.transform.offset_x = (i - (len(dirs) - 1) / 2) * w
    if i:
        s.blend_type = "ALPHA_OVER"
    if len(dirs) == 2:
        t = strips.new_effect(name=f"t{i}", type="TEXT", channel=i * 2 + 2 + 4, frame_start=1, length=n) if "length" in strips.bl_rna.functions["new_effect"].parameters else strips.new_effect(name=f"t{i}", type="TEXT", channel=i * 2 + 2 + 4, frame_start=1, frame_end=n + 1)
        t.text, t.font_size, t.location = ("BEFORE", "NOW")[i], h // 14, (0.04 + 0.5 * i, 0.93)
        t.use_shadow = True
        for k in ("anchor_x", "alignment_x"):
            try:
                setattr(t, k, "LEFT")
            except Exception:
                pass
r = S.render.image_settings
if hasattr(r, "media_type"):
    r.media_type = "VIDEO"
r.file_format = "FFMPEG"
S.render.ffmpeg.format, S.render.ffmpeg.codec, S.render.ffmpeg.constant_rate_factor = "MPEG4", "H264", "HIGH"
S.render.filepath = os.path.join(root, a[1])
bpy.ops.render.render(animation=True)
print("video", a[1], n, "frames", os.path.getsize(os.path.join(root, a[1])) // 1024, "KB")
