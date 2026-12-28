"""Write a JEO Editor timeline as a NEW CapCut draft ("Open in CapCut").

  py capcut_export.py < timeline.json      (JSON on stdin, JSON result on stdout)

Safety rules:
  * Existing CapCut drafts are only READ, to learn the shape of CapCut's own
    entries (one of them is used as the pattern). They are never changed.
  * The new draft goes into its own new folder. Nothing is ever overwritten.
  * CapCut's shared index file (root_meta_info.json) is not touched; CapCut
    finds the new folder by itself the next time it starts.

CapCut can change this format in any update, which would break this export.
Tested against CapCut 9.7.
"""
import copy
import json
import os
import shutil
import sys
import time
import uuid

DRAFTS = os.path.join(os.environ.get("LOCALAPPDATA", ""), "CapCut", "User Data", "Projects", "com.lveditor.draft")
# where the new draft is written (tests point this at a scratch folder; the
# pattern is still read, never changed, from CapCut's own folder)
OUT_DRAFTS = os.environ.get("JEO_CAPCUT_DRAFTS") or DRAFTS
LEMON_MILK = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Microsoft", "Windows", "Fonts", "LEMONMILK-Bold.otf")
US = 1_000_000  # CapCut counts time in microseconds
# A new draft is called "(VIDEO SCRIPT) <project name>": CapCut names its exported
# video after the draft, and that is how the writer names finished videos.
NAME_PREFIX = "(VIDEO SCRIPT) "
# A small file put inside every draft this export writes. The name alone no
# longer says a draft is ours (the writer may name their own that way), so this
# file is what allows a draft to be replaced or skipped as a pattern.
MARKER = "jeo-export.json"


def is_ours(folder):
    """True for a draft JEO Editor wrote: it has the marker file, or the old "JEO " name."""
    return os.path.basename(folder).startswith("JEO ") or os.path.isfile(os.path.join(folder, MARKER))


def new_id():
    return str(uuid.uuid4()).upper()


def us(seconds):
    return int(round(float(seconds) * US))


def read_json(path):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def find_pattern():
    """Newest existing draft that has a video clip and a text: (content, meta)."""
    candidates = []
    for name in os.listdir(DRAFTS):
        folder = os.path.join(DRAFTS, name)
        if is_ours(folder):
            continue  # never use our own exports as the pattern
        content = os.path.join(folder, "draft_content.json")
        meta = os.path.join(folder, "draft_meta_info.json")
        if os.path.isfile(content) and os.path.isfile(meta):
            candidates.append((os.path.getmtime(content), content, meta))
    for _, content_path, meta_path in sorted(candidates, reverse=True):
        try:
            content = read_json(content_path)
            tracks = content.get("tracks") or []
            has_video = any(t.get("type") == "video" and t.get("segments") for t in tracks)
            has_text = any(t.get("type") == "text" and t.get("segments") for t in tracks)
            if has_video and has_text and content["materials"].get("videos") and content["materials"].get("texts"):
                return content, read_json(meta_path), os.path.dirname(content_path)
        except (OSError, ValueError, KeyError):
            continue
    return None, None, None


_LIBRARY = None


def library():
    """Effects and transitions the user has already used in CapCut, by name.

    CapCut effects are downloaded packages. Their entries are copied from the
    user's own drafts. CapCut empties its download folder now and then (seen
    after the update to 9.9: every package gone, then fetched again on use),
    so an entry whose package folder is missing is kept as "offline": it still
    carries CapCut's own ids, and CapCut downloads the package again when the
    draft is opened.
    """
    global _LIBRARY
    if _LIBRARY is not None:
        return _LIBRARY
    found = {"video_effects": {}, "transitions": {}, "masks": {}, "shape": None, "effect_segment": None, "effect_track": None,
             "offline": {"video_effects": {}, "transitions": {}}}
    # the user's projects, plus the copies CapCut keeps of cloud projects
    folders = []
    for name in os.listdir(DRAFTS):
        folder = os.path.join(DRAFTS, name)
        if is_ours(folder):
            continue
        if name.startswith(".cloud_cache_") and os.path.isdir(folder):
            folders += [os.path.join(folder, inner) for inner in os.listdir(folder)]
        else:
            folders.append(folder)
    def changed(folder):
        try:
            return os.path.getmtime(os.path.join(folder, "draft_content.json"))
        except OSError:
            return 0

    # newest first, so entries have the shape the current CapCut writes
    for folder in sorted(folders, key=changed, reverse=True):
        path = os.path.join(folder, "draft_content.json")
        if not os.path.isfile(path):
            continue
        try:
            content = read_json(path)
        except (OSError, ValueError):
            continue
        materials = content.get("materials") or {}
        for kind in ("video_effects", "transitions"):
            for item in materials.get(kind) or []:
                name, where = item.get("name"), item.get("path") or ""
                if not name:
                    continue
                if os.path.exists(where):
                    found[kind].setdefault(name, item)
                elif item.get("effect_id") or item.get("resource_id"):
                    # a real folder path is what CapCut writes in a local draft;
                    # cloud copies hold a placeholder instead, so they come second
                    kept = found["offline"][kind].get(name)
                    if kept is None or ("placeholder" in (kept.get("path") or "") and "placeholder" not in where):
                        found["offline"][kind][name] = item
        if found["shape"] is None and (materials.get("shapes") or []):
            found["shape"] = materials["shapes"][0]
        # masks (circle, rectangle...), by shape, if CapCut still has the shape
        for item in materials.get("common_mask") or []:
            shape = item.get("resource_type")
            if shape and os.path.exists(item.get("path") or "") and shape not in found["masks"]:
                found["masks"][shape] = item
        if found["effect_segment"] is None:
            for track in content.get("tracks") or []:
                if track.get("type") == "effect" and track.get("segments"):
                    found["effect_track"] = {k: v for k, v in track.items() if k != "segments"}
                    found["effect_segment"] = track["segments"][0]
                    break
    _LIBRARY = found
    return found


def rgb(hex_colour, fallback=(1, 1, 1)):
    try:
        value = hex_colour.lstrip("#")
        return [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    except (AttributeError, ValueError, IndexError):
        return list(fallback)


def first(materials, kind, type_name=None):
    for item in materials.get(kind) or []:
        if type_name is None or item.get("type") == type_name:
            return item
    return None


def segment_pattern(content, track_type, want_clip):
    for track in content["tracks"]:
        if track.get("type") != track_type:
            continue
        for segment in track["segments"]:
            if (segment.get("clip") is not None) == want_clip:
                return track, segment
    return None, None


class Draft:
    def __init__(self, pattern, data):
        self.pattern = pattern
        self.data = data
        self.width = int(data["width"])
        self.height = int(data["height"])
        self.materials = {key: [] for key, value in pattern["materials"].items() if isinstance(value, list)}
        for key, value in pattern["materials"].items():
            if not isinstance(value, list):
                self.materials[key] = copy.deepcopy(value)
        self.tracks = []
        self.media_cache = {}
        self.warnings = []
        self.notes = []

    # ----- small helper materials every clip points at -----
    def helper(self, kind, type_name=None, fallback=None):
        source = first(self.pattern["materials"], kind, type_name) or fallback
        if source is None:
            return None
        item = copy.deepcopy(source)
        item["id"] = new_id()
        self.materials.setdefault(kind, []).append(item)
        return item

    def speed(self, value):
        item = self.helper("speeds", fallback={"type": "speed", "mode": 0, "speed": 1.0, "curve_speed": None})
        item["speed"] = float(value)
        item["mode"] = 0
        item["curve_speed"] = None
        return item["id"]

    def clip_refs(self, speed_value, with_canvas):
        refs = [self.speed(speed_value)]
        for kind, type_name in (("placeholder_infos", None),) + ((("canvases", None),) if with_canvas else ()) + (
            ("material_animations", None),
            ("sound_channel_mappings", None),
            ("vocal_separations", None),
        ):
            item = self.helper(kind, type_name)
            if item is None:
                continue
            if kind == "material_animations":
                item["animations"] = []
            refs.append(item["id"])
        return refs

    def keyframes(self, item, scale_factor=1.0, speed=1.0, source_start=0.0):
        """JEO keyframes -> CapCut common_keyframes.

        Texts and stickers count from the segment start. Video and photo
        segments count in SOURCE time: from the start of the media file, so a
        clip trimmed to start at 33 s has its keyframes at 33 s + ... (checked
        in the user's own FALLING DOG project).
        """
        kinds = {
            "scale": ("KFTypeScaleX", lambda v: abs(v) * scale_factor),
            "x": ("KFTypePositionX", lambda v: v / (self.width / 2)),
            "y": ("KFTypePositionY", lambda v: -v / (self.height / 2)),
            "rotation": ("KFTypeRotation", float),
            "opacity": ("KFTypeAlpha", float),
        }
        result = []
        for name, points in (item.get("keyframes") or {}).items():
            if name not in kinds or len(points) < 2:
                continue
            property_type, convert = kinds[name]
            result.append(
                {
                    "id": new_id(),
                    "material_id": "",
                    "property_type": property_type,
                    "keyframe_list": [
                        {
                            "id": new_id(),
                            "curveType": "Line",
                            "time_offset": us(float(source_start) + float(at) * speed),
                            "left_control": {"x": 0.0, "y": 0.0},
                            "right_control": {"x": 0.0, "y": 0.0},
                            "values": [float(convert(float(value)))],
                            "string_value": "",
                            "graphID": "",
                        }
                        for at, value in points
                    ],
                }
            )
        return result

    def clip_box(self, item):
        signed = float(item.get("scale", 1))
        scale = abs(signed)
        return {
            "scale": {"x": scale, "y": float(item.get("scaleY", scale)) if item.get("scaleY") else scale},
            "rotation": float(item.get("rotation", 0)),
            "rotation3d": [],
            # CapCut: 0,0 is the centre; 1 = half the frame; up is positive
            "transform": {
                "x": float(item.get("x", 0)) / (self.width / 2),
                "y": -float(item.get("y", 0)) / (self.height / 2),
            },
            # a mirrored clip is a negative width scale in JEO
            "flip": {"vertical": False, "horizontal": signed < 0},
            "alpha": float(item.get("opacity", 1)),
        }

    def track(self, track_type, segments, overlay=False):
        source, _ = segment_pattern(self.pattern, track_type, track_type != "audio")
        track = {k: copy.deepcopy(v) for k, v in (source or {}).items() if k != "segments"}
        track.update({"id": new_id(), "type": track_type, "segments": segments, "attribute": 0, "name": "", "is_default_name": True})
        track["flag"] = 2 if overlay and track_type == "video" else 0
        index = len(self.tracks)
        for segment in segments:
            segment["track_render_index"] = index
        self.tracks.append(track)

    # ----- pictures and video -----
    def video_material(self, item):
        key = (item["path"], item["kind"])
        if key in self.media_cache:
            return self.media_cache[key]
        material = copy.deepcopy(first(self.pattern["materials"], "videos"))
        is_photo = item["kind"] == "image"
        material.update(
            {
                "id": new_id(),
                "unique_id": "",
                "type": "photo" if is_photo else "video",
                "path": item["path"].replace("\\", "/"),
                "material_name": item.get("name", os.path.basename(item["path"])),
                "duration": 10_800_000_000 if is_photo else us(item.get("mediaDuration", 0)),
                "width": int(item.get("mediaWidth") or self.width),
                "height": int(item.get("mediaHeight") or self.height),
                "has_audio": not is_photo,
                "local_material_id": "",
                "origin_material_id": "",
                "freeze": None,
            }
        )
        material["crop"] = {
            "upper_left_x": 0.0, "upper_left_y": 0.0, "upper_right_x": 1.0, "upper_right_y": 0.0,
            "lower_left_x": 0.0, "lower_left_y": 1.0, "lower_right_x": 1.0, "lower_right_y": 1.0,
        }
        self.materials["videos"].append(material)
        self.media_cache[key] = material["id"]
        return material["id"]

    def video_segment(self, item, render_index):
        _, pattern = segment_pattern(self.pattern, "video", True)
        segment = copy.deepcopy(pattern)
        speed = float(item.get("speed", 1))
        duration = us(item["duration"])
        volume = 0.0 if item.get("muted") or item["kind"] == "image" else float(item.get("volume", 1.0))
        segment.update(
            {
                "id": new_id(),
                "material_id": self.video_material(item),
                "source_timerange": {"start": us(item.get("sourceIn", 0)), "duration": int(round(duration * speed))},
                "target_timerange": {"start": us(item["start"]), "duration": duration},
                "speed": speed,
                "volume": volume,
                "last_nonzero_volume": 1.0,
                "clip": self.clip_box(item),
                "extra_material_refs": self.clip_refs(speed, with_canvas=True),
                "render_index": render_index,
                "keyframe_refs": [],
                "common_keyframes": self.keyframes(item, speed=speed, source_start=float(item.get("sourceIn", 0))),
                "group_id": "",
                "visible": True,
            }
        )
        for mask in item.get("masks") or ([item["mask"]] if item.get("mask") else []):
            self.add_mask(segment, mask)
        return segment

    def add_mask(self, segment, mask):
        """A JEO mask (already in CapCut's numbers) as a CapCut mask on the segment."""
        shape = mask.get("shape", "circle")
        template = library()["masks"].get(shape)
        if template is None:
            note = f"{shape} mask (use CapCut's {shape.capitalize()} mask once on any clip, then export again)"
            if note not in self.warnings:
                self.warnings.append(note)
            return
        material = copy.deepcopy(template)
        material["id"] = new_id()
        material["config"] = {
            **(template.get("config") or {}),
            "width": float(mask["width"]),
            "height": float(mask["height"]),
            "centerX": float(mask["centerX"]),
            "centerY": float(mask["centerY"]),
            "rotation": float(mask.get("rotation", 0)),
            "feather": float(mask.get("feather", 0)),
            "expansion": 0.0,
            "roundCorner": float(mask.get("roundCorner", 0)),
            "invert": bool(mask.get("invert", False)),
            "aspectRatio": 1.0,
        }
        self.materials.setdefault("common_mask", []).append(material)
        segment["extra_material_refs"].append(material["id"])
        segment["enable_video_mask"] = True

    # ----- effects and transitions (CapCut's own, copied from the user's drafts) -----
    def library_entry(self, kind, name):
        """CapCut's entry for an effect or transition; notes it when CapCut must fetch it again."""
        if not name:
            return None
        lib = library()
        source = lib[kind].get(name)
        if source is None:
            source = lib["offline"][kind].get(name)
            if source is not None:
                note = f"{name}: CapCut downloads it again when you open the project, so be online. If it shows as missing there, use {name} once in CapCut and export again."
                if note not in self.notes:
                    self.notes.append(note)
        return source

    EFFECT_NAMES = {"split": "RGB Distort", "shake": "Shake"}
    TRANSITION_NAMES = {"glare": "Glare II"}

    def effect_segment(self, item):
        lib = library()
        name = self.EFFECT_NAMES.get(item.get("kind"))
        source = self.library_entry("video_effects", name)
        if source is None or lib["effect_segment"] is None:
            hint = f"use CapCut's {name} effect once on any clip, then export again" if name else "CapCut has no matching effect"
            warning = f"effect: {item.get('name', item.get('kind'))} ({hint})"
            if warning not in self.warnings:
                self.warnings.append(warning)
            return None
        material = copy.deepcopy(source)
        material["id"] = new_id()
        self.materials.setdefault("video_effects", []).append(material)
        segment = copy.deepcopy(lib["effect_segment"])
        segment.update(
            {
                "id": new_id(),
                "material_id": material["id"],
                "target_timerange": {"start": us(item["start"]), "duration": us(item["duration"])},
                "extra_material_refs": [],
                "render_index": 11000,
                "keyframe_refs": [],
                "common_keyframes": [],
                "visible": True,
            }
        )
        return segment

    # ----- spotlight = a circle mask on the clip (outside the circle goes black) -----
    def add_spotlight_mask(self, segment, clip, spot):
        template = library()["masks"].get("circle")
        if template is None:
            if "spotlight" not in " ".join(self.warnings):
                self.warnings.append("spotlight (use CapCut's Circle mask once on any clip, then export again)")
            return
        # the clip as shown: fitted into the frame, then scaled and moved
        media_w = float(clip.get("mediaWidth") or self.width)
        media_h = float(clip.get("mediaHeight") or self.height)
        fit = min(self.width / media_w, self.height / media_h)
        signed = float(clip.get("scale", 1))
        shown_w = media_w * fit * abs(signed)
        shown_h = media_h * fit * abs(float(clip.get("scaleY") or signed))
        # CapCut: centre in half-sizes of the clip (-1..1, up is positive),
        # size as a part of the clip (measured on the user's own project)
        center_x = (float(spot["x"]) - float(clip.get("x", 0))) / (shown_w / 2)
        center_y = -(float(spot["y"]) - float(clip.get("y", 0))) / (shown_h / 2)
        if signed < 0:
            center_x = -center_x
        mask = copy.deepcopy(template)
        mask["id"] = new_id()
        mask["config"] = {
            **(template.get("config") or {}),
            "width": 2 * float(spot["radius"]) / shown_w,
            "height": 2 * float(spot["radius"]) / shown_h,
            "centerX": center_x,
            "centerY": center_y,
            "rotation": 0.0,
            "feather": 0.3,
            "expansion": 0.0,
            "roundCorner": 0.0,
            "invert": False,
            "aspectRatio": 1.0,
        }
        self.materials.setdefault("common_mask", []).append(mask)
        segment["extra_material_refs"].append(mask["id"])
        segment["enable_video_mask"] = True

    def add_transition(self, item, main_segments):
        """A transition belongs to the clip that ends on the cut."""
        source = self.library_entry("transitions", self.TRANSITION_NAMES.get(item.get("style")))
        cut = us(item["start"] + item["duration"] / 2)
        before = min(
            main_segments[:-1],
            key=lambda seg: abs(seg["target_timerange"]["start"] + seg["target_timerange"]["duration"] - cut),
            default=None,
        )
        if source is None or before is None:
            self.warnings.append(f"transition: {item.get('name', item.get('style'))} (no matching CapCut transition on this computer)")
            return
        material = copy.deepcopy(source)
        material.update({"id": new_id(), "duration": us(item["duration"]), "is_overlap": False})
        self.materials.setdefault("transitions", []).append(material)
        before["extra_material_refs"].append(material["id"])

    # ----- shapes: the ▼ under tags and the curved arrow, as real CapCut shapes -----
    SHAPE_FALLBACK = {
        "type": "shape", "shape_type": 4, "roundness": [], "global_alpha": 1.0, "color": "",
        "border_line_style": 0, "border_width": 0.0, "border_color": "#FFFFFF",
        "shadow_color": "#000000", "shadow_alpha": 0.5, "shadow_distance": 10.0, "shadow_angle": 45.0,
        "check_flag": 49, "name": "polycon_item", "combo_info": {"text_templates": []}, "shape_scale": [],
        "border_alpha": 1.0, "shadow_ambiguity": 0.0, "endpoint_left_style": 0, "endpoint_right_style": 0,
        "line_style": 0, "constant_material_id": "",
        "fill_render_style": {"color": {"solid": {"color": "#FFFFFF", "alpha": 1.0},
            "gradient": {"color": [], "alpha": [], "percent": [], "angle": 0.0, "mode": "all", "style": "linear"},
            "texture": {"path": "", "flip": [], "scale": 1.0, "alpha": 1.0, "angle": 0.0, "blend": "no", "range": 0,
                        "fill": "tile", "resource_id": "", "effect_id": "", "play_speed": 1.0},
            "render_type": "solid"}, "alpha": 1.0},
    }

    # CapCut's "Fill" tick box of a shape is bit 16 of check_flag. Without it the
    # shape has a fill colour but CapCut draws nothing (seen 28 Dec 2026: a ▼
    # written with 33 was invisible until the user ticked Fill, which made it 49).
    SHAPE_FILL_ON = 16

    def shape_segment(self, item):
        template = library()["shape"] or self.SHAPE_FALLBACK
        material = copy.deepcopy(template)
        points = [float(v) for v in item["points"]]
        xs, ys = points[0::2], points[1::2]
        material.update(
            {
                "id": new_id(),
                "type": "shape",
                "name": "polycon_item",
                "shape_type": 4,
                "custom_points": points,
                "custom_points_in": [0.0] * len(points),
                "custom_points_out": [0.0] * len(points),
                "shape_size": [max(xs) - min(xs), max(ys) - min(ys)],
                "border_width": float(item.get("borderWidth", 0)),
                "border_color": str(item.get("border", "#FFFFFF")).upper(),
                "border_alpha": 1.0,
            }
        )
        style = material.setdefault("fill_render_style", copy.deepcopy(self.SHAPE_FALLBACK["fill_render_style"]))
        style.setdefault("color", {}).setdefault("solid", {})
        style["color"]["solid"]["color"] = str(item.get("fill", "#FFFFFF")).upper()
        style["color"]["solid"]["alpha"] = float(item.get("fillAlpha", 1))
        style["color"]["render_type"] = "solid"
        # always tick Fill for a shape that has one, whatever the copied pattern had
        flags = int(material.get("check_flag") or 33)
        if float(item.get("fillAlpha", 1)) > 0:
            flags |= self.SHAPE_FILL_ON
        material["check_flag"] = flags
        self.materials.setdefault("shapes", []).append(material)
        _, pattern = segment_pattern(self.pattern, "sticker", True)
        if pattern is None:
            _, pattern = segment_pattern(self.pattern, "text", True)
        segment = copy.deepcopy(pattern)
        box = self.clip_box({**item, "scale": 1.0})
        segment.update(
            {
                "id": new_id(),
                "material_id": material["id"],
                "source_timerange": None,
                "target_timerange": {"start": us(item["start"]), "duration": us(item["duration"])},
                "clip": box,
                "uniform_scale": {"on": True, "value": 1.0},
                "extra_material_refs": [],
                "render_index": 14001,
                "keyframe_refs": [],
                "common_keyframes": self.keyframes(item),
                "group_id": "",
                "visible": True,
            }
        )
        return segment

    # ----- texts -----
    def text_segment(self, item):
        _, pattern = segment_pattern(self.pattern, "text", True)
        material = copy.deepcopy(first(self.pattern["materials"], "texts"))
        words = item["text"] + ("\n▼" if item.get("triangle") else "")
        try:
            style = json.loads(material["content"])["styles"][0]
        except (ValueError, KeyError, IndexError):
            style = {
                "fill": {"content": {"render_type": "solid", "solid": {"color": [1, 1, 1]}}},
                "strokes": [{"content": {"render_type": "solid", "solid": {"color": [0, 0, 0]}}, "width": 0.08, "mode": 0}],
            }
        # JEO shows the same numbers CapCut does: font size = fontSize x 12/5.478,
        # scale = JEO scale x 120 % (your standard text is CapCut 12 at 120 %)
        font_size = capcut_font_size(item)
        style["size"] = font_size
        style["range"] = [0, len(words.encode("utf-16-le")) // 2]
        fill = item.get("color") or "#ffffff"
        style["fill"] = {"content": {"render_type": "solid", "solid": {"color": rgb(fill)}}}
        if item.get("stroke", True):
            style["strokes"] = [
                {
                    "content": {"render_type": "solid", "solid": {"color": rgb(item.get("strokeColor") or "#000000", (0, 0, 0))}},
                    "width": 0.08,
                    "mode": 0,
                }
            ]
        else:
            style["strokes"] = []
        for key, flag in (("bold", "bold"), ("italic", "italic"), ("underline", "underline")):
            if item.get(flag):
                style[key] = True
            else:
                style.pop(key, None)
        if os.path.isfile(LEMON_MILK):
            style["font"] = {"path": LEMON_MILK.replace("\\", "/"), "id": ""}
        material.update(
            {
                "id": new_id(),
                "content": json.dumps({"text": words, "styles": [style]}, ensure_ascii=False),
                "recognize_text": "",
                "base_content": "",
                "text_color": fill.upper(),
                "font_size": font_size,
                "alignment": {"left": 0, "center": 1, "right": 2}.get(item.get("align", "center"), 1),
            }
        )
        if item.get("stroke", True):
            material["border_color"] = (item.get("strokeColor") or "#000000").lower()
            material["border_width"] = 0.08
        else:
            material["border_width"] = 0.0
        if item.get("background"):
            # a box behind the words (CapCut's "background" text style)
            material.update(
                {
                    "background_style": 1,
                    "background_color": item["background"].lower(),
                    "background_alpha": 1.0,
                    "background_round_radius": 0.2,
                    "background_height": 0.14,
                    "background_width": 0.14,
                    "background_horizontal_offset": 0.0,
                    "background_vertical_offset": 0.0,
                }
            )
        self.materials["texts"].append(material)

        refs = []
        animation = self.helper("material_animations")
        if animation is not None:
            animation["animations"] = []
            refs.append(animation["id"])
        segment = copy.deepcopy(pattern)
        # JEO scale 1 = CapCut 120 %; the size difference is in the font size
        # (measured: JEO 4.2 = CapCut 12 at 92 %, so 5.478 = 12 at 120 %)
        text_factor = TEXT_SCALE
        signed = float(item.get("scale", 1))
        box = self.clip_box({**item, "scale": text_factor * signed, **({"scaleY": text_factor * float(item["scaleY"])} if item.get("scaleY") else {})})
        segment.update(
            {
                "id": new_id(),
                "material_id": material["id"],
                "source_timerange": None,
                "target_timerange": {"start": us(item["start"]), "duration": us(item["duration"])},
                "clip": box,
                "extra_material_refs": refs,
                "render_index": 14000,
                "keyframe_refs": [],
                "common_keyframes": self.keyframes(item, scale_factor=text_factor),
                "group_id": "",
                "visible": True,
            }
        )
        return segment

    # ----- sound -----
    def audio_segment(self, item):
        _, pattern = segment_pattern(self.pattern, "audio", False)
        source_material = first(self.pattern["materials"], "audios")
        if pattern is None or source_material is None:
            self.warnings.append("Sounds were left out (the pattern draft has no sound to copy the shape from).")
            return None
        material = copy.deepcopy(source_material)
        material.update(
            {
                "id": new_id(),
                "unique_id": "",
                "type": "extract_music",
                "name": item.get("name", os.path.basename(item["path"])),
                "path": item["path"].replace("\\", "/"),
                "duration": us(item.get("mediaDuration", item["duration"])),
                "category_name": "local",
                "wave_points": [],
                "local_material_id": "",
            }
        )
        self.materials["audios"].append(material)
        speed = float(item.get("speed", 1))
        duration = us(item["duration"])
        refs = [self.speed(speed)]
        for kind in ("placeholder_infos", "sound_channel_mappings", "vocal_separations"):
            helper = self.helper(kind)
            if helper is not None:
                refs.append(helper["id"])
        segment = copy.deepcopy(pattern)
        segment.update(
            {
                "id": new_id(),
                "material_id": material["id"],
                "source_timerange": {"start": us(item.get("sourceIn", 0)), "duration": int(round(duration * speed))},
                "target_timerange": {"start": us(item["start"]), "duration": duration},
                "speed": speed,
                "is_tone_modify": False,
                "volume": float(item.get("volume", 1)),
                "last_nonzero_volume": 1.0,
                "extra_material_refs": refs,
                "render_index": 0,
                "keyframe_refs": [],
                "common_keyframes": [],
            }
        )
        return segment


def split_at(clips, times):
    """Cut clips where a spotlight starts or ends, so only that part is masked."""
    result = []
    for clip in clips:
        pieces = [clip]
        for at in sorted(set(times)):
            piece = pieces[-1]
            start, end = piece["start"], piece["start"] + piece["duration"]
            if not (start + 0.05 < at < end - 0.05):
                continue
            offset = at - start
            speed = float(piece.get("speed", 1))
            left = {**piece, "duration": offset}
            right = {
                **piece,
                "start": at,
                "duration": end - at,
                "sourceIn": float(piece.get("sourceIn", 0)) + offset * speed,
                # the right part's animation starts later
                "keyframes": {
                    name: [[t - offset, v] for t, v in points if t >= offset]
                    for name, points in (piece.get("keyframes") or {}).items()
                },
            }
            left["keyframes"] = {
                name: [[t, v] for t, v in points if t <= offset]
                for name, points in (piece.get("keyframes") or {}).items()
            }
            pieces[-1:] = [left, right]
        result += pieces
    return result


def lay_out_rows(items):
    """Things that overlap in time need separate tracks."""
    rows = []
    for item in sorted(items, key=lambda entry: entry["start"]):
        for row in rows:
            if row[-1]["start"] + row[-1]["duration"] <= item["start"] + 1e-6:
                row.append(item)
                break
        else:
            rows.append([item])
    return rows


STANDARD_TEXT_SIZE = 5.478  # JEO fontSize shown as 12 (see apps/web/src/jeo/text-units.ts)
TEXT_SCALE = 1.2  # JEO text scale 1 is shown, and exported, as 120 %


def capcut_font_size(item):
    """JEO fontSize as CapCut's font size, the number the JEO panel shows."""
    size = float(item.get("size", STANDARD_TEXT_SIZE)) * 12 / STANDARD_TEXT_SIZE
    return round(size, 1)


def unique_folder(name):
    safe = "".join(ch for ch in name if ch not in '<>:"/\\|?*').strip() or "export"
    candidate = f"{NAME_PREFIX}{safe}"
    number = 2
    while os.path.exists(os.path.join(OUT_DRAFTS, candidate)):
        candidate = f"{NAME_PREFIX}{safe} ({number})"
        number += 1
    return candidate


def main():
    data = json.load(sys.stdin)
    if not os.path.isdir(DRAFTS) or not os.path.isdir(OUT_DRAFTS):
        return {"ok": False, "error": "CapCut's project folder was not found on this computer."}
    pattern, pattern_meta, pattern_folder = find_pattern()
    if pattern is None:
        return {"ok": False, "error": "No existing CapCut project with a video and a text was found to use as the pattern."}

    missing = [entry["path"] for entry in data["clips"] + data.get("audio", []) if not os.path.isfile(entry["path"])]
    if missing:
        return {"ok": False, "error": f"A media file is missing: {missing[0]}"}

    draft = Draft(pattern, data)
    spotlights = data.get("spotlights", [])
    main_clips = split_at(
        [clip for clip in data["clips"] if not clip.get("overlay")],
        [edge for spot in spotlights for edge in (spot["start"], spot["start"] + spot["duration"])],
    )
    overlay_clips = [clip for clip in data["clips"] if clip.get("overlay")]
    main_clips.sort(key=lambda c: c["start"])
    main_segments = [draft.video_segment(clip, 0) for clip in main_clips]
    for clip, segment in zip(main_clips, main_segments):
        middle = clip["start"] + clip["duration"] / 2
        for spot in spotlights:
            if spot["start"] - 1e-3 <= middle <= spot["start"] + spot["duration"] + 1e-3:
                draft.add_spotlight_mask(segment, clip, spot)
                break
    effects = data.get("effects", [])
    for item in effects:
        if item.get("kind") == "transition":
            draft.add_transition(item, main_segments)
    draft.track("video", main_segments)
    for row in lay_out_rows(data.get("texts", [])):
        draft.track("text", [draft.text_segment(item) for item in row])
    for row in lay_out_rows(data.get("shapes", [])):
        draft.track("sticker", [draft.shape_segment(item) for item in row])
    for number, row in enumerate(lay_out_rows(overlay_clips)):
        draft.track("video", [draft.video_segment(clip, 1 + number) for clip in row], overlay=True)
    for row in lay_out_rows([item for item in effects if item.get("kind") != "transition"]):
        segments = [segment for segment in (draft.effect_segment(item) for item in row) if segment]
        if segments:
            lib = library()
            draft.tracks.append({**(lib["effect_track"] or {}), "id": new_id(), "type": "effect", "segments": segments, "attribute": 0, "flag": 0, "name": "", "is_default_name": True})
            for segment in segments:
                segment["track_render_index"] = len(draft.tracks) - 1
    for row in lay_out_rows(data.get("audio", [])):
        segments = [segment for segment in (draft.audio_segment(item) for item in row) if segment]
        if segments:
            draft.track("audio", segments)

    duration = us(data["duration"])
    content = copy.deepcopy({key: value for key, value in pattern.items() if key not in ("materials", "tracks")})
    content.update(
        {
            "id": new_id(),
            "name": "",
            "duration": duration,
            "fps": float(data.get("fps", 30)),
            "canvas_config": {"ratio": "original", "width": draft.width, "height": draft.height, "background": None},
            "materials": draft.materials,
            "tracks": draft.tracks,
            "keyframes": {key: [] for key in (pattern.get("keyframes") or {})},
            "keyframe_graph_list": [],
            "relationships": [],
            "time_marks": None,
            "cover": None,
            "retouch_cover": None,
            "extra_info": None,
            "group_container": None,
            "lyrics_effects": [],
            "static_cover_image_path": "",
            "create_time": 0,
            "update_time": 0,
        }
    )

    folder_name = unique_folder(data.get("name", "export"))
    folder = os.path.join(OUT_DRAFTS, folder_name)
    now = int(time.time() * US)
    meta = copy.deepcopy(pattern_meta)
    meta.update(
        {
            "draft_id": new_id(),
            "draft_name": folder_name,
            "draft_fold_path": folder.replace("\\", "/"),
            "draft_root_path": OUT_DRAFTS.replace("\\", "/"),
            "draft_cover": "",
            "draft_materials": [{**entry, "value": []} for entry in pattern_meta.get("draft_materials", []) if isinstance(entry, dict)],
            "draft_materials_copied_info": [],
            "draft_segment_extra_info": [],
            "draft_removable_storage_device": "",
            "draft_timeline_materials_size_": sum(os.path.getsize(p) for p in {entry["path"] for entry in data["clips"] + data.get("audio", [])}),
            "tm_draft_create": now,
            "tm_draft_modified": now,
            "tm_draft_removed": 0,
            "tm_duration": duration,
            "cloud_draft_cover": False,
            "cloud_draft_sync": False,
            "cloud_package_completed_time": "",
            "draft_cloud_last_action_download": False,
            "draft_cloud_template_id": "",
            "tm_draft_cloud_completed": "",
            "tm_draft_cloud_entry_id": -1,
            "tm_draft_cloud_modified": 0,
            "tm_draft_cloud_parent_entry_id": -1,
            "tm_draft_cloud_space_id": -1,
            "tm_draft_cloud_user_id": -1,
        }
    )

    os.makedirs(folder)  # fails if it exists: never overwrite

    def write(relative, value):
        target = os.path.join(folder, relative)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "w", encoding="utf-8") as handle:
            if isinstance(value, str):
                handle.write(value)
            else:
                json.dump(value, handle, ensure_ascii=False, separators=(",", ":"))

    def copy_from_pattern(relative, target_relative=None, fallback=None):
        """Small settings files have no project data; reuse the pattern's."""
        source = os.path.join(pattern_folder, relative)
        target = os.path.join(folder, target_relative or relative)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        if os.path.isfile(source):
            shutil.copyfile(source, target)
        elif fallback is not None:
            write(target_relative or relative, fallback)

    # CapCut 9.x layout: the project lists its timelines in Timelines\project.json
    # and keeps each timeline in Timelines\<timeline id>\, mirrored at the top.
    timeline_id = content["id"]
    timeline_dir = os.path.join("Timelines", timeline_id)
    write("draft_content.json", content)
    write(os.path.join(timeline_dir, "draft_content.json"), content)
    write("draft_meta_info.json", meta)
    write(MARKER, {"madeBy": "JEO Editor", "project": str(data.get("name", "")), "created": now})
    write(
        os.path.join("Timelines", "project.json"),
        {
            "config": {
                "color_space": -1,
                "hdr_vivid": False,
                "mixed_track_mode_on": bool(content.get("mixed_track_mode_on", False)),
                "render_index_track_mode_on": bool(content.get("render_index_track_mode_on", False)),
                "use_float_render": False,
            },
            "create_time": now,
            "id": new_id(),
            "main_timeline_id": timeline_id,
            "timelines": [
                {"create_time": now, "id": timeline_id, "is_marked_delete": False, "name": folder_name, "update_time": now}
            ],
            "update_time": now,
            "version": 0,
        },
    )
    write(
        "timeline_layout.json",
        {
            "dockItems": [{"dockIndex": 0, "ratio": 1, "timelineIds": [timeline_id], "timelineNames": [folder_name]}],
            "layoutOrientation": 1,
        },
    )
    seconds_now = int(time.time())
    write(
        "draft_settings",
        "[General]\ncloud_last_modify_platform=windows\n"
        f"draft_create_time={seconds_now}\ndraft_last_edit_time={seconds_now}\nreal_edit_seconds=0\nreal_edit_keys=0\n",
    )
    write("draft_biz_config.json", "")
    write("draft_virtual_store.json", {"draft_materials": [], "draft_virtual_store": []})
    write("performance_opt_info.json", {"manual_cancle_precombine_segs": None, "need_auto_precombine_segs": None})
    write(os.path.join("common_attachment", "attachment_action_scene.json"), {"action_scene": {"removed_segments": [], "segment_infos": []}})
    write(os.path.join("common_attachment", "coperate_create.json"), {"roomInfo": {"room_id": ""}})
    timeline_guides = {
        "reference_lines_config": {"horizontal_lines": [], "is_lock": False, "is_visible": False, "vertical_lines": []},
        "safe_area_type": 0,
    }
    for base in ("", timeline_dir):
        write(os.path.join(base, "common_attachment", "attachment_pc_timeline.json"), timeline_guides)
        copy_from_pattern("attachment_pc_common.json", os.path.join(base, "attachment_pc_common.json"))
        copy_from_pattern("attachment_editing.json", os.path.join(base, "attachment_editing.json"))
    copy_from_pattern("draft_agency_config.json")
    copy_from_pattern(os.path.join("common_attachment", "attachment_script_video.json"))

    cover = data.get("cover")
    if cover and os.path.isfile(cover):
        for base in ("", "Timelines", timeline_dir):
            shutil.copyfile(cover, os.path.join(folder, base, "draft_cover.jpg"))
        meta["draft_cover"] = "draft_cover.jpg"
        write("draft_meta_info.json", meta)

    return {
        "ok": True,
        "draftName": folder_name,
        "draftPath": folder,
        "counts": {"clips": len(data["clips"]), "texts": len(data.get("texts", [])), "audio": len(data.get("audio", []))},
        "warnings": draft.warnings,
        "notes": draft.notes,
    }


if __name__ == "__main__":
    try:
        print(json.dumps(main()))
    except Exception as error:  # noqa: BLE001 - always answer with JSON
        print(json.dumps({"ok": False, "error": f"{type(error).__name__}: {error}"}))
