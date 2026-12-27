"""How they come down: seven ways, and which dunk, layup and jumper takes which. A move's own marks and length stay as they are (he is free
again when he always was): this is only what he does between touching the floor and then.

Times are frames after he touches down (E = the move's last). body: (when, hips high, ahead, bows); bend: (when, spine, chest); tip:
(when, leans right). near / far: a foot, (when, out to its side, ankle high, ahead, toes down): `near` is down first. right / left: an arm,
(when, place, fingers, palm), going back or ahead with him; left out = up to ready, as ever. All against a man facing his way."""

FL = 0.0418
E = "E"
LOW = ((-0.22, 0.52, 0.27), (0.05, 0.3, 0.95), (0.6, -0.5, 0.6))
LANDS = {
    # deep and soft, both feet at once
    "soft": dict(body=[(4, 0.385, -0.085, 0.42), (8, 0.43, -0.07, 0.32), (E, 0.455, -0.05, 0.25)], bend=[(4, 0.28, 0.06), (E, 0.14, 0.04)]),
    # one foot, then the other out in front of it: he rides it out
    "one": dict(body=[(3, 0.45, -0.02, 0.26), (7, 0.405, 0.02, 0.38), (E, 0.465, 0.0, 0.22)], bend=[(5, 0.20, 0.05), (E, 0.12, 0.04)], tip=[(3, 0.10), (8, -0.05), (E, 0)],
        near=[(0, 0.13, FL, -0.05, 0)], far=[(-2, 0.17, 0.17, -0.16, 0.9), (0, 0.17, 0.13, -0.12, 0.7), (6, 0.19, FL, 0.16, 0)],
        right=[(4, (-0.29, 0.58, 0.10), (-0.1, 0.0, 1), (0.6, -0.75, 0.2))], left=[(4, (-0.26, 0.57, 0.22), (0.0, 0.3, 0.95), (0.6, -0.6, 0.5))]),
    # he was hit: pitches forward, a quick step to catch himself
    "stumble": dict(body=[(3, 0.415, 0.02, 0.56), (8, 0.415, 0.08, 0.52), (E, 0.46, 0.05, 0.28)], bend=[(4, 0.30, 0.08), (E, 0.16, 0.04)], tip=[(3, 0.08), (8, -0.06), (E, 0)],
        near=[(0, 0.18, FL, -0.04, 0), (6, 0.18, FL, -0.04, 0.5)], far=[(0, 0.18, FL, 0.0, 0), (4, 0.16, 0.12, 0.14, 0.2), (7, 0.18, FL, 0.27, 0)],
        right=[(3, (-0.30, 0.56, 0.26), (0.0, 0.1, 1), (0.4, -0.85, 0.2))], left=[(3, (-0.29, 0.60, 0.20), (-0.1, 0.2, 0.97), (0.5, -0.8, 0.2)), (8, (-0.28, 0.56, 0.24), (0.0, 0.2, 1), (0.5, -0.8, 0.3))]),
    # up tall and backing off, watching it
    "back": dict(body=[(4, 0.42, -0.09, 0.18), (8, 0.47, -0.11, 0.06), (E, 0.50, -0.10, 0.08)], bend=[(4, 0.10, 0.02), (E, 0.06, 0.02)],
        near=[(0, 0.18, FL, 0.02, 0)], far=[(0, 0.18, FL, 0.02, 0), (5, 0.17, 0.11, -0.10, 0.5), (8, 0.19, FL, -0.22, 0.1)],
        right=[(2, (-0.18, 0.78, 0.18), (0.0, 0.1, 1), (0.2, -0.95, 0.1)), (6, (-0.23, 0.62, 0.09), (0.0, 0.3, 0.95), (0.6, -0.7, 0.3)), (E, (-0.24, 0.64, 0.10), (0.0, 0.4, 0.9), (0.6, -0.2, 0.7))], left=[(4, (-0.26, 0.58, 0.07), (0.0, 0.2, 0.98), (0.8, -0.5, 0.3)), (E, (-0.24, 0.64, 0.10), (0.0, 0.4, 0.9), (0.6, -0.2, 0.7))]),
    # no stopping: straight off back down the floor
    "run": dict(body=[(3, 0.42, -0.02, 0.32), (7, 0.48, 0.03, 0.38), (E, 0.495, 0.04, 0.38)], bend=[(4, 0.16, 0.04), (E, 0.12, 0.04)],
        near=[(0, 0.15, FL, -0.03, 0), (7, 0.13, FL, -0.06, 0.4), (E, 0.11, FL + 0.05, -0.13, 0.9)], far=[(0, 0.16, FL, 0.0, 0), (4, 0.13, 0.12, 0.0, 0.7), (E, 0.10, 0.17, 0.20, 0.2)],
        right=[(4, (-0.25, 0.64, 0.10), (0.1, 0.2, 0.98), (0.95, 0, 0)), (E, (-0.15, 0.80, 0.23), (0.25, 0.8, 0.5), (0.9, -0.2, 0.1))], left=[(4, (-0.24, 0.62, 0.16), (0.1, 0.2, 0.98), (0.95, 0, 0)), (E, (-0.26, 0.61, -0.03), (0.1, -0.2, 0.97), (0.95, 0.1, 0.1))]),
    # a big man's: the floor shakes, fists down, and up tall
    "heavy": dict(body=[(3, 0.375, -0.09, 0.34), (7, 0.405, -0.07, 0.16), (E, 0.50, -0.03, 0.04)], bend=[(3, 0.22, 0.05), (E, 0.02, -0.02)],
        near=[(0, 0.25, FL, 0.02, 0)], far=[(0, 0.25, FL, -0.02, 0)],
        right=[(4, (-0.27, 0.49, 0.12), (0.1, -0.5, 0.85), (0.9, -0.2, 0.2)), (E, (-0.26, 0.57, 0.08), (0.1, -0.3, 0.95), (0.9, -0.1, 0.2))], left=[(4, (-0.27, 0.49, 0.12), (0.1, -0.5, 0.85), (0.9, -0.2, 0.2)), (E, (-0.26, 0.57, 0.08), (0.1, -0.3, 0.95), (0.9, -0.1, 0.2))]),
    # let go of the rim: feet together, knees, hands still up in front of him
    "drop": dict(body=[(3, 0.46, -0.04, 0.16), (7, 0.42, -0.06, 0.26), (E, 0.495, -0.02, 0.10)], bend=[(5, 0.14, 0.03), (E, 0.06, 0.02)],
        near=[(0, 0.12, FL, 0.03, 0)], far=[(0, 0.12, FL, -0.03, 0)],
        right=[(3, (-0.28, 0.72, 0.20), (-0.1, 0.75, 0.65), (0.3, -0.45, 0.85)), (8, (-0.26, 0.58, 0.20), (0.0, 0.4, 0.9), (0.6, -0.4, 0.7))], left=[(3, (-0.28, 0.72, 0.20), (-0.1, 0.75, 0.65), (0.3, -0.45, 0.85)), (8, (-0.26, 0.58, 0.20), (0.0, 0.4, 0.9), (0.6, -0.4, 0.7))]),
}
WHO = {
    "one": "d_glide d_walk d_torch d_360 d_oopback d_stretch d_late l_over l_scoop l_offer l_hide l_hide2 l_hide3 l_sweep l_euro2 l_high l_360 l_mill l_shelf j_oneleg j_onelegl j_onelegr j_run j_flare j_split j_kick j_heel",
    "stumble": "d_poster d_lean d_side d_put d_putone d_cradle d_pump l_under l_runner l_duck l_inside l_rock l_spin2 l_dip l_heave j_lean j_into j_under j_double j_heave2",
    "back": "d_star d_switch d_revone l_float l_drop l_hang l_rainbow j_fade j_fadeup j_left j_right j_pose j_rainbow j_ankles j_away j_room j_side j_archer j_sling",
    "run": "d_one d_quick d_base d_mule d_oopside d_putleft l_quick l_roll l_switch l_wrong l_bait j_catch j_snap j_pull j_flick j_logo j_sidestep",
    "heavy": "d_hammer d_axe d_drop d_puttwo d_stand d_toma d_cuff d_cannon l_power l_two l_hop2 l_careful l_put j_push j_heave j_cellar j_star",
    "drop": "d_two d_eagle d_knees d_split d_oop d_ooptwo d_clutch d_swing j_pin j_high j_tuck j_hang j_knees j_frog",
}
LAND_OF = {m: k for k, ms in WHO.items() for m in ms.split()}


def at(keys, N, E_):
    """The keys of one of these, on the move's own clock (what comes after its end is left out)."""
    out = [(E_ if k[0] == E else min(N + k[0], E_ - 1), *k[1:]) for k in keys]
    return [k for i, k in enumerate(out) if i == len(out) - 1 or out[i + 1][0] > k[0]]
