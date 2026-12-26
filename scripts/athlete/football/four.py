"""The four balls as clips: blender -b --python four.py -- shoulder high   Pictures from four.html?film=1. For each: from the game's camera, then from the side, both at real speed,
then the side once more at half speed. Into BB Players/animations/source/football2/films/."""
import os, sys
import bpy

root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../../source/football2"))
os.makedirs(os.path.join(root, "films"), exist_ok=True)
S = bpy.context.scene
S.render.fps, S.view_settings.view_transform = 30, "Standard"
r = S.render.image_settings
if hasattr(r, "media_type"):
    r.media_type = "VIDEO"
r.file_format = "FFMPEG"
S.render.ffmpeg.format, S.render.ffmpeg.codec, S.render.ffmpeg.constant_rate_factor = "MPEG4", "H264", "HIGH"
for ball in sys.argv[sys.argv.index("--") + 1 :]:
    S.sequence_editor_clear()
    S.sequence_editor_create()
    E = S.sequence_editor
    strips, at = (E.strips if hasattr(E, "strips") else E.sequences), 1
    for cam, slow in (("game", 1), ("side", 1), ("side", 2)):
        d = os.path.join(root, "shots", "four", f"{ball}-{cam}")
        files = [f for f in sorted(os.listdir(d)) if f.endswith(".png") for _ in range(slow)]
        s = strips.new_image(f"{cam}{slow}", os.path.join(d, files[0]), 1, at)
        for f in files[1:]:
            s.elements.append(f)
        at += len(files)
        w, h = bpy.data.images.load(os.path.join(d, files[0])).size
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = w // 2 * 2, h // 2 * 2, 100
    S.frame_start, S.frame_end = 1, at - 1
    S.render.filepath = os.path.join(root, "films", f"{ball}.mp4")
    bpy.ops.render.render(animation=True)
    print("film", ball, at - 1, "pictures")
