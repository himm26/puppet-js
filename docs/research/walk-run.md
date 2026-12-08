# Human walk and run: ground truth for a procedural 2D gait

Purpose: a reference to check our procedural walk/run cycle against. Numbers come from gait-analysis sources and animation sources. Every number has a source tag; the tags are listed in "Sources" at the end.

How to read it:

- **Cycle percent.** 0% = heel strike of the reference leg (call it the right leg). 50% = heel strike of the other leg. 100% = next heel strike of the reference leg. One cycle (stride) = two steps.
- **(S)** after a tag means "snippet level": the number came from a search-result summary of that source and I could not open the full page. Treat as lower confidence.
- **(derived)** means I calculated it from sourced numbers. The arithmetic is shown.
- "Not found" means I looked and did not find a figure I could cite.
- All values are for healthy adults on level ground at a comfortable speed unless stated. Real people vary a lot; treat single numbers as typical, not exact.

---

## 1. Walk: phases and timing

### 1.1 Clinical phases (Rancho Los Amigos / Perry)

| Phase | % of cycle | What happens |
|---|---|---|
| Initial contact | 0-2 | Heel touches. |
| Loading response | 2-12 | Foot drops flat, knee bends, body weight moves onto the leg. First double support. |
| Midstance | 12-31 | Single support. Body rides up and over the planted foot. |
| Terminal stance | 31-50 | Heel lifts, body falls forward past the foot. |
| Pre-swing | 50-62 | Other foot has landed. Second double support. Knee bends fast, toe leaves at about 60-62%. |
| Initial swing | 62-75 | Thigh swings forward, knee reaches peak bend. |
| Mid-swing | 75-87 | Foot passes under the body; shin reaches vertical at about 87%. |
| Terminal swing | 87-100 | Knee straightens, leg reaches for the next heel strike. |

Source: [AAPMR]. A simpler split used by [OUHSC-stance] is loading 0-10, midstance + terminal stance 10-50, pre-swing 50-60, swing 60-100. The boundaries differ by 1-2 points between sources; this is normal.

### 1.2 Events inside the cycle

| Event | % of cycle | Source |
|---|---|---|
| Heel contact | 0 | [Neumann] |
| Foot flat | about 8 | [Neumann] |
| Opposite toe-off (double support ends) | 10 | [Neumann] |
| Heel rise (heel-off) | about 30, range 30-40 | [Neumann] |
| Opposite heel contact | 50 | [Neumann] |
| Toe-off | 60 | [Neumann] |
| Feet adjacent (swing foot passes stance foot) | 73 | [Neumann] |
| Swing shin vertical | 87 | [Neumann] |

### 1.3 Stance, swing, double support

| Quantity | Value | Source |
|---|---|---|
| Stance share | about 60% (60-62%) | [Neumann], [AAPMR], [UBC], [MannHagy] (62%) |
| Swing share | about 40% | same |
| Double support, total per cycle | 20% (two periods of about 10%: 0-10 and 50-60) | [AAPMR], [Perry] |
| Double support at free speed / fast speed | 24% / 16% | [Neumann] |
| Double support, other figures | 21-24% at self-selected speed (S); 25% | [PMC-table] (S), [UBC] |
| Single support | about 40% of the cycle per leg | [AAPMR], [Perry] |

How these change with speed:

- Faster walking: stance share shrinks, mostly because double support shrinks [MSK]. Slower walking: double support grows both in seconds and in percent [PMC3104090] (S).
- Double support reaches zero at the walk-to-run change. Running has no double support; it has flight phases instead [Neumann].

### 1.4 The animator's four poses, mapped to the same cycle

Standard "natural" walk: 12 frames per step at 24 fps = 2 steps per second (Williams calls this "march time") [ASK p.109-110]. A full cycle is 24 frames.

| Pose | Frame (24-frame cycle) | % of cycle (derived: (frame-1)/24) | What defines it |
|---|---|---|---|
| Contact | 1 and 13 | 0 and 50 | Heel touches, legs widest, no weight on the front foot yet. Body height is in the middle, "neither an up or down" [ASK p.116]. |
| Down (recoil) | 4 and 16 | 12.5 and 62.5 | Front leg bends and takes the weight. Lowest body position [ASK p.107-108]. |
| Passing | 7 and 19 | 25 and 75 | Swing foot passes the stance leg. Stance leg is straight, so body is "slightly higher" than at contact [ASK p.107]. |
| Up (push-off) | 10 and 22 | 37.5 and 87.5 | Back foot pushes off, pelvis/body/head at the highest position [ASK p.108]. |

Frame numbers: [Monmouth], [Rusty], [CAVE], [AnimExplainers] all use 1/4/7/10. Williams' rule: "the weight goes down just after the contact; the weight goes up just after the passing position" [ASK p.108].

**Disagreement to know about.** Gait labs put the centre of mass lowest at 5% and 55% and highest at 30% and 80% [Neumann]. Animators put the low at about 12% and the high at about 37%. So the animation convention places both the low and the high about 7 points later than the measured centre of mass. Possible reasons (my reading, not from a source): animators track the pelvis and head, not the whole-body centre of mass, and they exaggerate on purpose. Williams says a traced (rotoscoped) real walk "floats" and that animators "increase the ups and the downs" to get weight [ASK p.106]. For a procedural cycle, treat 5-12% as the acceptable window for the low and 30-37% for the high.

---

## 2. Walk: what each part does

### 2.1 Legs: hip, knee, ankle (sagittal plane, the same leg followed through one cycle)

Flexion = joint bent. Hip extension = thigh behind the body. DF = dorsiflexion (toes up), PF = plantarflexion (toes down).

| Phase | % | Hip | Knee | Ankle / foot |
|---|---|---|---|---|
| Initial contact | 0 | 30° flexion | 0-5° flexion (almost straight) | Neutral, maybe 3° PF. Sole at about 25° to the floor, heel first. |
| Loading response | 2-12 | Still flexed, starts to extend | Bends to 15° (peak 18° as single support begins) | Foot drops quickly to 10° PF (foot flat at about 8%) |
| Midstance | 12-31 | Extends through neutral | Straightens again | Shin rolls forward over the fixed foot: 5° PF to 5° DF |
| Terminal stance | 31-50 | Reaches 10° extension (thigh behind body) | 0° to slightly hyperextended | Max DF 10° at heel rise; heel lifts at 30-40% |
| Pre-swing | 50-62 | Returns toward 0° at toe-off | Bends fast and passively to 35-40° | PF to 20°; toes bend back 45-55° at the ball of the foot |
| Initial swing | 62-75 | Flexes to 20° | Peak 60° at about 73% | Comes back toward neutral |
| Mid-swing | 75-87 | 30° flexion | Opens to about 30° | Neutral; toe clears the floor by only 1.2-1.9 cm |
| Terminal swing | 87-100 | Just over 30° flexion, peak just before contact | Straightens to 0° | Neutral or 3-5° PF |

Sources: [Perry] for most cells; [Neumann] for the 35° knee at toe-off, 60° at 73%, hip 0° at toe-off, toe extension 45-55°, toe clearance 1.2-1.9 cm; [WikiLower] agrees (hip 30° flexion to 10-15° extension, knee 10-15° in loading with peak at about 15% of cycle, 60° swing peak, ankle 10° DF, 15-20° PF). Toe clearance 1.29 cm at mid-swing in Winter's data [ToeClear] (S).

Things an animation programmer should notice:

- The knee has **two bends per cycle**: a small one under load (15-18°, peak at about 12-15%) and a big one in swing (60°, peak at 73%). A stance leg that stays straight, or stays bent, is wrong.
- The knee is **nearly straight twice**: at heel strike and again in late stance (about 40%).
- The knee is **already bent 35-40° when the toe leaves** the ground. The big swing bend starts in pre-swing, while the toe is still planted.
- **Peak hip flexion comes just before heel strike**, not at it. The leg reaches, then the foot is brought slightly back/down onto the ground. Vertical heel speed just before contact is only about 0.05 m/s [Neumann]: the heel is placed, not dropped.
- The swing foot moves fastest in the middle of swing (about 4.5 m/s forward at mid-swing, i.e. more than 3x body speed) [Neumann]. Williams says the same in animator's terms: the foot "picks up slowly", goes "fast through the middle", and has "a slow put down" [ASK p.139].

### 2.2 Foot: the three rockers

| Rocker | Pivot | When | What you see |
|---|---|---|---|
| 1. Heel rocker | Heel | 0 to foot flat (about 8%; sources say 8%, 12% or 15% (S)) | Foot lands heel first at about 25° and slaps down to flat. Pulls the shin forward and bends the knee to 15°. |
| 2. Ankle rocker | Ankle | Foot flat to heel rise (about 8% to 30-40%) | Foot is flat and still. Shin rotates forward over it (5° PF to 10° DF). |
| 3. Forefoot rocker | Ball of foot | Heel rise to toe-off (30-40% to 60%) | Heel lifts, body rolls over the ball of the foot, toes bend back 45-55°. |

Sources: [Perry] (rocker names, 25° heel strike, 15° knee from heel rocker), [Neumann] (timing), [Rockers] (S) for the disagreement on heel-rocker length.

Animation sources on the foot: the heel leads and the foot follows; lock the heel flat for weight; keep the back foot and toe on the ground "until the very last instant" [ASK p.136, p.162]. Foot fully flat about 2 frames after contact at 24-25 fps (derived: 2/24 = 8%, matches the lab figure) and toes slap down about a frame later [CAVE].

Foot placement seen from above/front: step width 8-10 cm between heel centres; toes point out 5-7° [Neumann]. Older figures: width 8.1 cm men / 7.1 cm women, toe-out 7° / 6° [OUHSC-stride].

### 2.3 Pelvis

| Motion | Amount | Timing | Source |
|---|---|---|---|
| Vertical (follows centre of mass) | about 5 cm total up-down, two bumps per cycle | Lowest at 5% and 55% (double support). Highest at 30% and 80% (single support, leg vertical). | [Neumann], [OUHSC-gait], [Perry] |
| Lateral shift | about 4 cm total side to side (other source: about 6 cm). One left-right swing per cycle. | Farthest over the right foot at 30%, over the left at 80%. Centred at 5% and 55%. | [Neumann] (4 cm), [OUHSC-gait] (6 cm) |
| Rotation about vertical | 3-4° each direction (about 8° total). Classic figure: 4° each side. Grows with speed. | Forward on the side of the leg that is landing. Turns inward for the first 15-20% of that leg's stance, then outward. | [Neumann], [Perry], [SixDet] (S), [OUHSC-gait] |
| Lateral tilt (hip drop on swing side) | about 4-5° | The swing-side hip drops during the first 15-20% of the cycle (just after the swing foot leaves), then rises from 20 to 60%. | [Perry] (4°), [SixDet] (S) (5°), [Neumann] (timing) |
| Forward/back tilt | 2-4° total. Grows with speed. | Two small cycles per stride. | [Neumann], [Perry] (about 4°) |
| Forward speed | Not constant | Slowest at 30% and 80% (top of the arc), fastest at 5% and 55% (double support). | [Neumann] |

Notes:

- Sources disagree on frontal-plane pelvis numbers. [Neumann] as extracted also gave "10-15° in total" for frontal-plane pelvis-on-femur motion; that is hip joint motion (pelvis relative to thigh), not pelvis tilt relative to the horizon. Use 4-5° for the visible tilt of the belt line.
- The "six determinants of gait" (Saunders, Inman, Eberhart 1953) claimed that pelvic rotation, pelvic tilt and stance knee bend exist to flatten the path of the centre of mass. Later measurement shows they have only a minor flattening effect [SixDet] (S), [WikiGait]. For us the lesson is: these motions are real and visible, but the 5 cm vertical bounce is still there. Do not flatten it away.
- The pelvis slows down at the top of each arc and speeds up through double support [Neumann]. A pelvis that moves forward at constant speed is a common cause of a "gliding" look.

### 2.4 Spine, chest, shoulders

| Motion | Amount | Timing / phase | Source |
|---|---|---|---|
| Shoulder girdle rotation about vertical | 7-9° total | Opposite direction to the pelvis | [Neumann] |
| Same, measured at 1.5 m/s | 8.1 ± 2.5° | | [Pontzer] |
| Lumbar spine twist | 3-5° each direction | | [Neumann] |
| Pelvis-to-shoulder phase difference | about 149° (± 42°) at walking speed: close to opposite, but **not exactly 180°** | | [Pontzer] |
| Thorax-to-pelvis phase vs speed | about 20° at slow speed (chest turns **with** the pelvis), about 140° at 1.5 m/s (close to opposite). The change is gradual. | | [TrunkReview] |
| Side bend | Not found as a number | Animation sources: shoulders tilt opposite to the hips [ASK p.145] | |

Key point: **counter-rotation of chest against pelvis depends on speed.** In a slow stroll the chest and pelvis turn nearly together. Full counter-rotation appears only at normal-to-brisk speed, and even then the chest lags a bit behind exact opposition. A cycle that always uses exact 180° opposition at every speed will look mechanical.

### 2.5 Head

| Quantity | Value | Source |
|---|---|---|
| Vertical travel | Reported values range from about 2 to 9 cm between studies | [NASA] |
| Pitch (nod) | 1.5° to 8.5° between studies | [NASA] |
| Pitch vs vertical travel | Opposite phase: as the body goes up the head tips down a little, and the reverse. This keeps the eyes on a target. | [NASA], [Pozzo] (S) |
| Yaw (turning left-right) | 5.2 ± 1.1° at 1.5 m/s. Always less than shoulder rotation. | [Pontzer] |
| Yaw vs side shift | Opposite phase: as the body shifts right the head turns slightly left. | [NASA] |
| Shock | Head accelerations are 10-40% lower than at the lower trunk | [Neumann] |
| Speed effect | Below about 1.2 m/s there is little head pitch in space; above it, vertical head travel grows and compensating pitch appears | [Hirasaki] (S) |

So: the head goes up and down with the body (it is not locked in space), but it rotates less than the shoulders and is smoother than the pelvis. Animation rule that matches: the head stays fairly level and bobs less than the hips [AnimExplainers]; the head path should be "mostly straight up and down", not circles or figure-8s, or it reads as a pigeon [ASK p.123]. Williams also notes the amount of head up-down is the first thing we read in a walk [ASK p.105].

### 2.6 Arms

| Quantity | Value | Source |
|---|---|---|
| Shoulder angle range | About 25° behind the body (extension) to about 10° in front (flexion): about 35° total at normal speed. Another study: amplitude 24.6 ± 2.4° (S). | [Neumann], [ArmRU] (S) |
| Forward vs back | Not symmetric: the upper arm goes farther back than forward (25° vs 10°). The elbow bend on the forward swing makes the hand travel forward anyway. | [Neumann] |
| Elbow | About 20° bent when the arm is back, about 45° when it is forward. Mean elbow range 29.7 ± 10.2° in another study (S). | [Neumann], [ElbowKR] (S) |
| Phase vs legs (lab) | Arm is fully back at heel strike of the same-side leg (0%) and fully forward at about 50% (heel strike of the opposite leg). So each arm moves with the opposite leg. | [Neumann] |
| Phase vs legs (animation) | In a normal walk the arm swing is at its widest **on the down pose, not on the contact** (about 3 frames = 12% of cycle after heel strike). | [ASK p.107, p.147] |
| Lag down the arm (animation) | Upper arm extreme on the down pose (frame 4); elbow extreme 2 frames later; hand 2 frames after that (4 frames = about 17% of cycle after the upper arm). The author says to reduce this drag if it is too much. | [Rusty] |
| Hand path | An arc, lowest point in the middle of the swing; sometimes a flat figure-8 | [ASK p.147] |
| Amplitude vs speed | Grows with speed | [Neumann], [WikiArm] |
| Very slow walking | Below about 0.8 m/s the arms swing at 2:1 with the legs (both arms move forward and back together twice per stride); above it, 1:1 alternating | [WikiArm] |
| Passive or active | Mostly passive: the arms act like hanging weights driven by the trunk, and they damp trunk and head rotation | [Pontzer] |

Disagreement: the lab source puts arm extremes at the heel strikes (no lag). Animation sources put them 2-3 frames after contact (about 8-12% of the cycle), with the hand later still. Both agree the arm is **not earlier** than the opposite leg. A small lag (roughly 5-15% of the cycle), increasing from shoulder to hand, satisfies both.

Wrist and hand: no lab numbers found. Animation sources: the hand drags behind the forearm and the drag is strongest on the down pose [CAVE]; "break" the elbow and wrist at each end of the swing so the forearm and hand arrive late [ASK p.150-151].

### 2.7 Centre of mass path

| Quantity | Value | Source |
|---|---|---|
| Vertical travel | about 5 cm (would be about 7 cm without knee/pelvis smoothing) | [Neumann], [OUHSC-gait], [Perry] |
| Lateral travel | about 4 cm (another source: 6 cm). Wider if the feet are wider apart. | [Neumann], [OUHSC-gait] |
| Vertical frequency | 2 cycles per stride | [OUHSC-gait] |
| Lateral frequency | 1 cycle per stride | [OUHSC-gait] |
| Lowest, and centred | 5% and 55% | [Neumann] |
| Highest, and farthest to the side | 30% and 80% | [Neumann] |
| Vertical travel vs speed | Grows as walking speed rises | [NatureCOM] (S) |

Seen from behind, the centre of mass draws a flattened "U" or figure-8: up and to the side over each planted foot, down and through the middle in each double support. [CAVE] says the same from the animation side: the hips "form a figure of eight as the weight shifts from one leg to the other".

---

## 3. Run

Walking and running are different gaits, not a faster version of the same thing. A walk always has a foot on the ground; a run has both feet off the ground at some point in each step [ASK p.175]. In a walk the body is **highest** in the middle of stance; in a run it is **lowest** in the middle of stance and highest in the middle of flight. The two gaits have "nearly opposite patterns of vertical movement" [LeeFarley] (S).

### 3.1 Shares of the cycle

| Quantity | Jog / distance run | Sprint | Source |
|---|---|---|---|
| Stance share of one leg's cycle | 31% (classic study); 40-49% at 7 km/h down to 35-40% at 13 km/h (recreational, treadmill); about 41% at 2-3 m/s (derived from contact 0.30-0.32 s, stride 0.74-0.76 s) | 22% | [MannHagy], [MDPI-run], [Pontzer] |
| Toe-off point | 39% | 36% | [Novacheck] (S) |
| Flight | Two flight phases per cycle, one after each toe-off | Same | [ASK p.175] |
| Contact time per step | 0.29-0.36 s at 7 km/h; 0.24-0.28 s at 13 km/h; 274 ms at 10 km/h, 242 ms at 12 km/h (S); usual range 200-300 ms (S) | 96 ± 7 ms (elite, range 85-110) | [MDPI-run], [RunConsist] (S), [JHK-sprint] |
| Flight time per step | 81 ms at 10 km/h, 103 ms at 12 km/h (S) | 124 ± 7 ms | [RunConsist] (S), [JHK-sprint] |
| Stance share, sprint (derived) | | 96 / (2 x (96 + 124)) = 22% | [JHK-sprint] |

Sources disagree on the jog stance share (31% to 49%). It depends on speed and on the runner: slow recreational jogging is close to 45-50%, fast running close to 30-35%. Stance share drops as speed rises [MannHagy], [MDPI-run].

Note on [MDPI-run]: its table column called "flight time" (0.37-0.47 s) is too long to be the airborne time; it matches the swing time of one leg. I did not use it as flight time.

### 3.2 What each part does (jog vs sprint)

| Part | Jog / distance run | Sprint | Source |
|---|---|---|---|
| Body height | Lowest at mid-stance, highest mid-flight (opposite of walking). Body rides lower overall as speed rises (more hip, knee, ankle bend). | Same pattern, less bounce | [LeeFarley] (S), [MannHagy] |
| Vertical oscillation | 3-8 cm at 7 km/h, 5-8 cm at 9-11 km/h, 5-7 cm at 13 km/h (10th-90th percentile, men); about 5 cm at 2 m/s; 9.5 cm baseline in one retraining trial (S); consumer guides say 6-10 cm (S) | Not found | [MDPI-run], [JEB-gravity], [Trial] (S), [RunnersConnect] (S) |
| Forward lean of trunk | Sources disagree: most economical runners about 5.9°; preferred about 9° in one study; self-selected about 15-18° in others (S). Depends on how "lean" is measured. The trunk pitches forward in the first half of stance, peaks near mid-stance, then comes back (S). | Acceleration: 40-50° from vertical in the first 5 steps, more upright by steps 10-12 (coaching sources, S). Upright at top speed. | [PLOS-lean], [JEB-lean] (S), [TrunkPitch] (S), [SprintCoach] (S) |
| Foot strike | Heel first for most: 74.9% rearfoot, 23.7% midfoot, 1.4% forefoot in elite half-marathoners; 88.9% rearfoot in recreational 10 km runners (S). Foot-to-ground angle at contact 4-20° heel-down, rising with speed. | Forefoot (S) | [Hasegawa] (S), [WikiGait] (75%), [MDPI-run] |
| Where the foot lands | Slightly in front of the body, with the **knee already bent** | Toe about 0.4 ahead of the hip joint at touchdown (source table says cm, probably means m: unclear) | [WikiRun], [JHK-sprint] |
| Knee at contact | About 150° included angle = 30° bent | 156° included = 24° bent | [Hanley], [JHK-sprint] |
| Knee at mid-stance | Bends a further 15-20° after contact. About 40° at mid-stance vs 20° in walking (S). Elite runners bend less and for a shorter time. | Bends only about 7° more during contact | [Hanley], [RunChapter] (S), [JHK-sprint] |
| Knee at toe-off | About 160° included = 20° bent. **The knee does not fully straighten at push-off.** | 155° included = 25° bent | [Hanley], [JHK-sprint] |
| Peak knee bend in swing (heel recovery) | Included angle 55-60° = 120-125° of flexion. Other sources: 90° (S), 125° (S). Compare 60° in walking. | Included angle 40 ± 8° = about 140° of flexion: heel nearly touches the buttock | [Hanley], [RunChapter] (S), [JHK-sprint] |
| Knee drive / hip flexion | Thigh swings well in front of the body; faster distance runners flex the hip 14° more in mid-swing | Thigh reaches 21 ± 4° below horizontal (about 69° hip flexion, derived: 90 - 21) | [Hanley], [JHK-sprint] |
| Hip extension at toe-off | Small: about 9° past neutral, "the same as walking" (S); "usually a small amount of hyperextension" | Hip angle 181° at take-off: thigh in line with the trunk, almost no hyperextension | [RunChapter] (S), [Hanley], [JHK-sprint] |
| Ankle | Lands slightly dorsiflexed, dorsiflexes more at mid-stance, plantarflexes at push-off | Plantarflexes 42° during push-off | [Hanley], [JHK-sprint] |
| Shoulder rotation about vertical | 23.75° at 3 m/s (about 3x walking). Without arm swing it rises to 35.7°. | Not found | [Pontzer] |
| Pelvis rotation about vertical | Number not found (one snippet gives 8.3° and 11.2° without context (S)). Peak lumbo-pelvic rotation comes **before** foot strike in running; at foot strike in walking (S). Pelvis lags slightly behind thorax (S). | Not found | [Schache] (S), [Salford] (S) |
| Pelvis-to-shoulder phase | Smaller than in walking: roughly 90° (control value in the paper needs checking) vs about 150° in walking | Not found | [Pontzer] |
| Head | Yaw 6.1 ± 1.6° at 3 m/s; without arm swing 11.3°. Arms are what keep the head and chest quiet. | Not found | [Pontzer] |
| Arms: elbow | About 90° or less, held bent through the whole swing | Not found as a number | [WikiRun] |
| Arms: range and path | Hands travel from the hip to mid-chest height. Upper arm reaches about 45° behind the body. Hands should not cross the midline of the trunk. Arms and hands swing across the front when the upper body does not produce enough counter-rotation (S). | Bigger, more front-to-back | [WikiRun], [Hinrichs] (S) |
| Arms: phase | Opposite arm with each leg, as in walking | Same | [WikiRun], [ASK p.180-182] |

### 3.3 Cadence and stride vs speed

| Speed | Cadence (steps/min) | Stride length (two steps) | Source |
|---|---|---|---|
| 7 km/h (1.9 m/s) | 156-168 men, 154-176 women | 1.39-1.50 m men | [MDPI-run] |
| 9 km/h (2.5 m/s) | 156-168 men, 160-185 women | 1.78-1.93 m men | [MDPI-run] |
| 11 km/h (3.1 m/s) | 161-175 men, 168-191 women | 2.10-2.27 m men | [MDPI-run] |
| 13 km/h (3.6 m/s) | 165-182 men, 176-208 women | 2.39-2.63 m men | [MDPI-run] |
| 10 / 12 km/h | 170 / 175 (2.83 / 2.91 steps per second) (S) | | [RunConsist] (S) |
| Trained distance runners | 165-195 (2.75-3.25 Hz) | Example: step 1.50 m x 3.0 Hz = 4.5 m/s. Elite 10,000 m: step about 1.95 m. | [Hanley] |
| Elite sprint, 10.6 m/s | 274 (4.56 ± 0.22 steps per second, range 4.22-5.0) | Step 2.32 ± 0.11 m (so stride about 4.6 m) | [JHK-sprint] |

How speed is made:

- Speed = step length x cadence [Hanley].
- From jog to fast run (3.5 to 7 m/s) runners mostly **lengthen the stride**; cadence rises only a little. Above about 7 m/s stride length stops growing and **cadence** does the work [Dorn]. Contact time falls steadily with speed; flight time peaks at about 7 m/s then falls [Dorn].
- In the recreational range above, a speed rise of 86% (7 to 13 km/h) comes with about 7% more cadence and about 73% more stride length (derived from the men's midpoints in [MDPI-run]).

### 3.4 Run in animation terms

| Point | Source |
|---|---|
| A walker on 12 frames per step might run on 6 (4 steps per second). 8 frames = slow run. 4 frames = very fast run. | [ASK p.110, p.177] |
| Note: 4 steps per second is 240 steps/min, well above a real jog (160-180). Cartoon runs are faster than real ones. A real jog at 24 fps is about 8-9 frames per step (derived: 24 x 60 / 170). | derived from [MDPI-run] |
| Runs must be animated on ones (every frame) because so much changes in a short time. | [ASK p.178] |
| A "real" run has reduced arm action, "hardly any up and down on the body", and both feet off the ground for about 2 frames. | [ASK p.177] |
| More lean than a walk; the faster the figure, the more out of balance. | [ASK p.102, p.176] |
| In a fast run, do not make the two contact silhouettes identical: vary one (higher or lower). | [ASK p.180] |
| The heel leads and moves on an arc; the toe follows. | [ASK p.181] |

---

## 4. Typical numbers

### 4.1 Walking

| Quantity | Value | Source |
|---|---|---|
| Comfortable speed | 1.37 m/s; range 1.10-1.65 m/s; common average 1.4 m/s; men 1.49-1.54, women 1.31-1.40 | [Neumann], [WikiPWS], [MSK], [OUHSC-stride] |
| Cadence | 110 steps/min (1.87 per second); 117 (range 60-132); 107-125 | [Neumann], [OUHSC-stride], [MSK] |
| Animator's standard | 120 steps/min (12 frames per step). 16 frames = stroll (90/min). 20 = old or tired. 24 = slow (60/min). 8 = cartoon walk or slow run. | [ASK p.109-110] |
| Step length | 72 cm; 79 cm men / 66 cm women; 70 cm | [Neumann], [OUHSC-stride], [Perry] |
| Stride length | 1.44 m; 1.33-1.63 m | [Neumann], [MSK] |
| Step length relative to height or leg length | Not found in a source I could open | |
| Step width | 8-10 cm | [Neumann] |
| Toe-out | 5-7° | [Neumann] |
| Stride time | Slightly over 1 s; 1.05 s at 1.5 m/s | [Neumann], [Pontzer] |
| Max walking speed | 2.4-2.5 m/s (adults 20-50); race walkers over 3.3 m/s | [Neumann] |
| Cheapest speed (energy per distance) | 1.05-1.33 m/s depending on measure | [WikiPWS], [Neumann] |

### 4.2 How stride and cadence scale with walking speed

- Speed = step length x cadence [Neumann].
- People raise speed by lengthening the step **and** raising cadence together, keeping the ratio (step length / cadence) nearly constant. This "walk ratio" is about 0.0072 m per (step/min) for men and 0.0064 for women, at all walking speeds [Neumann]; other work gives 0.006-0.007 [WalkRatio] (S). Check: 0.72 m / 110 = 0.0065 (derived).
- With a fixed walk ratio, speed is proportional to cadence squared [WalkRatio] (S). Example (derived, walk ratio 0.0065): 90 steps/min gives step 0.59 m and 0.88 m/s; 110 gives 0.72 m and 1.31 m/s; 130 gives 0.85 m and 1.83 m/s.
- At the top end, step length reaches a limit and only cadence can rise [Neumann].
- With speed, these also grow: pelvis rotation, pelvis forward tilt, arm swing amplitude [Neumann]; vertical travel of the centre of mass [NatureCOM] (S); chest-pelvis counter-rotation phase [TrunkReview]. Double support shrinks from 24% to 16% [Neumann].

### 4.3 Walk-to-run transition

| Quantity | Value | Source |
|---|---|---|
| Speed | about 2.0 m/s; 2.1-2.2 m/s | [WikiTrans], [Neumann] |
| Cadence at transition | about 180 steps/min | [Neumann] |
| Froude number v²/(g x leg length) | about 0.5 (walking is physically impossible above 1.0) | [WikiTrans] |
| Example | Leg length 0.9 m: v = sqrt(0.5 x 9.81 x 0.9) = 2.1 m/s (derived) | |
| Trigger | Fatigue/discomfort in the shin muscles, not energy saving | [WikiTrans] |

For a character with unusual proportions, scale the transition speed with the square root of leg length.

---

## 5. Timing relations and overlaps: what makes it look alive

### 5.1 Lead and lag chain

No single lab source gives the whole chain with numbers. This table combines lab and animation sources.

| Part | Timing relative to heel strike of the leading leg | Source |
|---|---|---|
| Pelvis rotation | Forward on the landing side at contact | [OUHSC-gait] |
| Lowest body position | 5% (lab, centre of mass) to 12% (animation, down pose) later | [Neumann], [ASK p.108] |
| Chest/shoulder rotation | Opposes the pelvis but about 30-40° of phase short of exact opposition at normal speed (149° measured; 140° at 1.5 m/s). At slow speed it nearly follows the pelvis (20°). | [Pontzer], [TrunkReview] |
| Upper body lean and side tilt (animation) | Forward/back peak 2 frames after the down pose; side tilt peak 2 frames after the passing pose | [Rusty] |
| Upper arm | Extreme at contact (lab) or on the down pose, about 12% later (animation) | [Neumann], [ASK p.107] |
| Elbow / forearm | 2 frames (about 8%) after the upper arm | [Rusty] |
| Hand | 2 more frames after the elbow; strongest drag on the down pose | [Rusty], [CAVE] |
| Neck and head | Lag the chest: shift keys 2 frames later, head 1-2 frames more | [CAVE], [Rusty] |
| Soft parts, hair, clothes | Move opposite to the body: "when the character goes up, the drapery or hair or soft bits go down", and they are delayed | [ASK p.155-156, p.162] |

Williams' summary rule: delay parts, do not let everything arrive at the same time. If nothing is stretched, overlapped or delayed, the figure looks like "a paper cut-out moving around" [ASK p.157].

### 5.2 Drop and catch

- Walking is "a process of falling over and catching yourself just in time" [ASK p.102]. The lab description is the same: an inverted pendulum that vaults over the stiff stance leg, falls forward, and is redirected upward by the next leg at heel strike [Kuo].
- What it looks like: the body is highest and slowest at mid-stance (30%), then falls forward and down and speeds up, reaching its lowest and fastest point just after the next heel strike (55%) [Neumann]. Then the new leg bends 15° to absorb the landing and pushes the body back up.
- The contact pose has no weight on the front foot yet. Weight arrives on the down pose. "It's the down position where the legs are bent and the body mass is down where we feel the weight" [ASK p.106].
- Stance-side settling: as each foot lifts, the body weight is thrust forward and to the side over the other foot [ASK p.145]. Lab figure: 2 cm each side of centre (4 cm total), reached at mid-stance [Neumann].

### 5.3 Asymmetry and variability

| Quantity | Value | Source |
|---|---|---|
| Stride time variability (healthy young adults) | CV about 1.8 ± 0.8%; often quoted as "about 3% or less" | [GaitVar] (S) |
| Stride length variability | CV about 3.9 ± 1.0% | [GaitVar] (S) |
| Step width variability | CV 0.044 (4.4%) at 1.5 m/s; 5.3% with arms held still. Step width is the most variable of the basic measures (S). | [Pontzer], [GaitVar] (S) |
| Left-right asymmetry, healthy | Small. About 0.7 cm in step/stride length and about 0.6% in timing (S). | [Asym] (S) |
| What viewers notice | 5% asymmetry in step length or swing time is **not** seen as impaired; 13% is. Timing asymmetry reads slightly worse than length asymmetry. | [Frontiers-asym] |

Use: a perfectly repeating, perfectly mirrored cycle is outside the human range. Jitter of 1-3% in step timing, 2-4% in step length and about 5% in step width from step to step, plus a constant left-right difference below 5%, stays inside "normal". Williams' version: cycles "look just like what they are, cycles"; change the silhouette slightly on the second contact so it is not one step repeated [ASK p.111, p.126].

---

## 6. Starting, stopping, turning

### 6.1 Starting a walk

| Step | What happens | Source |
|---|---|---|
| 1. Preparation (before any foot moves) | Calf muscles relax and shin muscles fire. The centre of pressure under the feet moves **backward** and **toward the foot that will step**. | [GaitInit], [GaitInit2] (S) |
| 2. Result | Pushing back and toward the stepping foot throws the body the other way: the centre of mass starts falling **forward** and **toward the stance foot**. | [GaitInit], [GaitInit2] (S) |
| 3. First step | Speed at the end of the first step is already about 90% of the speed in the second step. | [GaitInit] |
| 4. Steady state | Reached in about 3 steps in experiments; reviews say 3 to 5. Older papers said 1-2 steps. | [GaitInit] |
| Duration of the preparation | Not found as a number I could cite | |

In animation terms: before the first step there is a small anticipation, a weight shift onto the leg that will stay planted. The first step is shorter in time than a normal step (in Williams' traced live-action example the starting step takes 12 frames and the following one 19, but that is a mime doing a stylised walk) [ASK p.140].

### 6.2 Stopping a walk

| Point | Source |
|---|---|
| A sudden stop is done in a single step, ending with one foot forward (leading) and one back (trailing). | [StopLimbs] (S) |
| The leading leg does most of the braking; its braking forces are larger and last longer. The faster the cadence, the more the load moves to the leading leg. | [StopLimbs] (S) |
| Planned stops take longer and use lower peak braking force than unplanned stops. | [StopMDPI] (S) |
| Young adults stop in one step most of the time; in one study they needed two steps in 20% of trials (older adults 46%). | [StopAge] (S) |
| Pressure under the feet moves in three stages: braking, transition, stabilising (to the heel, then the ball of the leading foot). | [StopCOP] (S) |
| Braking posture in degrees (trunk lean back, knee bend) | Not found |

### 6.3 Starting and stopping a run

| Point | Source |
|---|---|
| Sprint start: body leans 40-50° from vertical for about the first 5 steps and is more upright by steps 10-12 (coaching sources). | [SprintCoach] (S) |
| Step rate rises quickly in early acceleration and levels off at 4.5-5.0 steps per second. Most trained sprinters reach 80-85% of top speed by 20 m. | [Front-sprint] |
| Elite sprinters reach top speed at about 40-60 m (other sources say 55-70 m). | [SprintCoach] (S) |
| Going from an upright run into a sprint, a greater forward trunk lean goes with faster acceleration. | [RunToSprint] (S) |
| Starting an easy jog from standing, and stopping from a run (number of steps, posture) | Not found |

### 6.4 Turning while walking

| Point | Source |
|---|---|
| The head turns toward the new direction **before** the body: 0.2-0.6 s before the trunk; about 200 ms in an earlier study. The lead depends on how tight the curve is. | [Turn], [Grasso] (S) |
| Order: eyes, then head, then trunk. The head stays turned further into the curve than the trunk through much of the turn. | [Turn], [Grasso] (S) |
| The trunk also rolls (leans) into the turn early, but less reliably than the head yaws. | [TurnReview] (S) |
| Head-first is typical, not required: people can steer with the head held up to 56° off the walking direction. | [HeadFollow] (S) |
| Step turn vs spin turn (which foot pivots, how many steps) | Not found (Hase and Stein 1999 not retrieved) |

---

## 7. Common mistakes in animated walks and runs

| Mistake | Why it reads as wrong | Fix | Source |
|---|---|---|---|
| No up and down, or a smooth level body | "We don't get weight by a smooth level movement." Without down and up poses the body floats or looks like it is on wheels. | Put the low after contact and the high after passing. Animators exaggerate the real 5 cm. | [ASK p.106], [AnimExplainers] |
| Weight on the contact pose | Contact has no weight yet; putting the low there makes a different (double-bounce or stompy) walk. | Lowest point 5-12% after contact. | [ASK p.106-108, p.118] |
| Exactly repeating, mirrored cycle | "Cycles are mechanical and look just like what they are." | Vary the second step; run arms and head on their own timing. | [ASK p.111, p.126] |
| Everything moves at the same time | "Character moves like a robot, with all parts moving at the same time." | Offset chest, head, arm, forearm, hand by 1-4 frames. | [AnimMistakes] (S), [Rusty], [ASK p.157, p.162] |
| Arms in perfect step with the legs | Real and animated arms peak at or after the opposite heel strike, widest on the down. | Lag the arm; lag the hand more. | [ASK p.107], [Rusty] |
| Arms swing in straight lines, or flat in front view | Reads stiff, "wall smacking". | Hands on arcs from the shoulder; a little in-out in front view; elbow bends more in front. | [AnimExplainers], [Rusty], [Neumann] |
| Stiff torso; only the legs animate | Legs alone look mechanical. | Hip and shoulder counter-twist, side shift, tilt. | [AnimExplainers], [AnimMistakes] (S) |
| Sliding feet | Planted foot must stay fixed on the ground (move back at constant speed in an in-place cycle); cycle speed must match travel speed. | Even spacing while planted; lock the foot. | [AnimExplainers], [CAVE], [AnimMistakes] (S) |
| Knee pops | An IK leg that reaches full length snaps straight for one frame. | Keep a slight bend or adjust hip height/foot roll frame by frame; fix late, after the hips are final. | [Rusty], [AnimMistakes] (S) |
| Knees never straight | Loses the vault over the leg. "Use straight legs on contacts and push-off positions (going from straight to bent...)". | Near-straight at contact and at about 40%; bent on the down. | [ASK p.162] |
| Foot leaves too early | Kills the push-off. | "Delay the foot and toe leaving the ground until the very last instant." Heel rises at 30-40%, toe leaves at 60%. | [ASK p.162], [Neumann] |
| Feet parallel and straight ahead ("March of the Penguins") | Real feet toe out 5-7°. | Rotate feet out slightly. | [CAVE], [Neumann] |
| No hip tilt, belt line level | Front view goes dead. | Tilt the belt line and oppose it with the shoulders. | [ASK p.145-146, p.162] |
| Head locked level, or head drawing circles | Level head = tightrope walk, no weight. Circles or figure-8 = pigeon. | Mostly straight up and down, smaller than the hips, with a small delayed nod. | [ASK p.105, p.123], [AnimExplainers] |
| Even spacing, computer in-betweens | Swing foot at constant speed; body at constant speed. | Foot: slow lift, fast through the middle, slow put-down. Do not leave heel lift and foot roll to interpolation. | [ASK p.139], [Rusty], [CAVE] |
| Holding poses too long ("staccato") | Walk stutters. | Every pose should change something. | [CAVE] |
| Too much of everything | Exaggerated hip sway, bounce and drag read as a strut, not an everyday walk. | Tone down after blocking. | [Rusty], [CAVE] |
| Loop hiccup | Frame 25 duplicates frame 1. | Loop 24 frames only; smooth tangents at the loop point. | [Monmouth], [CAVE] |
| Run: too much bounce and arm swing | A real run has less arm action than a cartoon run and "hardly any up and down". | Keep run oscillation at or below walk oscillation in absolute terms (5-8 cm vs 5 cm for a body about 1.7 m tall). | [ASK p.177], [MDPI-run] |
| Run: identical left and right contacts | Reads as a two-frame flicker in fast runs. | Vary one contact silhouette. | [ASK p.180] |

---

## 8. How it reads in three camera views

No source gives view-by-view numbers. The table combines the lab numbers above with animation advice. Rows marked (geometry) are plain projection, not from a source.

| Feature | Side view | Three-quarter | Front view |
|---|---|---|---|
| Stride length | Fully visible | Shortened | Not visible. Shows only as the foot and leg getting bigger and smaller (geometry). |
| Vertical bounce (5 cm walk) | Visible | Visible | Visible. In front view this plus side sway carry the walk. |
| Side sway (4 cm total; 2 cm each way) | Invisible | Visible | Main cue. Body is farthest over the planted foot at mid-stance (30%, 80%) [Neumann]. Animation: "extreme weight shift over planted foot" at the passing pose [Rusty]. |
| Combined path of hips | Wave | Tilted figure-8 | Figure-8 / "U" [CAVE] |
| Pelvis rotation (3-4° each way) | Shows as the far hip moving forward/back: step looks longer | Clear | Shows as one hip nearer to camera; small |
| Hip drop (4-5°) | Invisible | Visible | Main cue. Belt line tilts; swing-side hip dips just after that foot leaves the ground [Neumann], [Perry]. |
| Shoulder tilt and twist | Twist shows as shoulder forward/back | Clear | Shoulders tilt opposite to the hips [ASK p.145]; twist shows as one shoulder nearer to camera |
| Arm swing | Fully visible (35° at the shoulder) | Visible | Shortened; shows as hands growing/shrinking and a small in-out arc. Flat arms look like "wall smacking" [Rusty]. |
| Foot placement width (8-10 cm) | Invisible | Slightly visible | Visible. Feet are closer to the centre line at contact and swing wider in the air [Rusty]. Narrow or crossing feet = tightrope/feminine walk with little bounce; wide feet = big bounce and sway [ASK p.105-106]. |
| Toe-out (5-7°) and knee direction | Invisible | Visible | Visible. Knees and toes point slightly outward; thigh rotates 6-7° each way and shin 8-9° through the cycle [Neumann]. |
| Knee bend | Fully visible | Visible | Shows only as the knee moving toward camera and the leg getting shorter (geometry) |
| Heel strike / toe-off | Visible (25° foot angle) | Visible | At contact you see the sole of the front foot; at toe-off the back foot is hidden behind the body (geometry) |
| Head | Bob and small nod | Both | Bob plus small side shift; head yaw about 5° [Pontzer] |
| Size change with depth | None | Some | Only matters if the camera is close; a walk in place has none (geometry) |

Notes on animation sources and hip tilt: they do not fully agree with the lab or with each other. Williams: "the belt line is down with the foot that is down and up with the foot that is up" [ASK p.146], and Rusty Animator rotates the hip up for the lifted leg at the passing pose [Rusty]. Another tutorial says the hip on the swinging leg should "dip slightly" [AnimExplainers]. The lab data says both happen in sequence: the swing-side hip dips first (first 15-20% of the cycle) and then rises from 20% to 60% [Neumann]. So "dip just after lift-off, level by passing, high as that leg reaches forward" fits all of them.

---

## 9. Checklist

Compare the code against each line. Percentages are of the full two-step cycle, 0% = right heel strike. "Left" events are the same numbers plus 50.

**Timing**

1. Right foot is on the ground from 0% to about 60% and in the air from 60% to 100% (walk). [Neumann]
2. Both feet are on the ground during 0-10% and 50-60%: about 20-24% of the cycle in total at normal speed, about 16% in a fast walk, zero in a run. [Neumann], [AAPMR]
3. At 120 steps/min a step takes 0.5 s (12 frames at 24 fps). Comfortable real cadence is 107-125 steps/min at 1.3-1.5 m/s. [ASK p.109], [MSK], [Neumann]
4. Step length divided by cadence stays near 0.0065 m per (step/min) across walking speeds (0.72 m at 110 steps/min). [Neumann]
5. The walk changes to a run at about 2.0-2.2 m/s, or where speed² / (g x leg length) reaches about 0.5. [WikiTrans], [Neumann]

**Pelvis and centre of mass (walk)**

6. The pelvis is lowest at about 5% and 55% (lab) and no later than about 12% and 62% (animation convention). It is not lowest at the moment of heel strike. [Neumann], [ASK p.108]
7. The pelvis is highest at about 30% and 80% (lab), up to about 37% and 87% (animation convention). [Neumann], [ASK p.108]
8. Total vertical travel is about 5 cm for an adult (about 3% of body height, derived from 5 cm / 1.7 m). [Neumann], [OUHSC-gait]
9. Total side-to-side travel is about 4 cm (up to 6 cm), one cycle per stride, farthest over the right foot at 30% and over the left at 80%. [Neumann], [OUHSC-gait]
10. Forward speed of the pelvis is not constant: slowest at 30% and 80%, fastest at 5% and 55%. [Neumann]
11. The pelvis rotates 3-4° each way about the vertical, forward on the side of the landing leg; more at higher speed. [Neumann]
12. The swing-side hip drops about 4-5° in the first 15-20% after that foot leaves the ground, then rises. [Perry], [Neumann]

**Legs and feet (walk)**

13. At heel strike the knee is within 0-5° of straight, the hip is flexed about 30°, and the sole is about 25° to the floor. [Perry]
14. The foot is flat by about 8% of the cycle (2 frames at 24 fps). [Neumann], [CAVE]
15. The stance knee bends to 15-18° by about 12-15%, then straightens again by about 40%. [Perry], [WikiLower]
16. The heel lifts at 30-40%; the toe leaves at about 60%. Between those, the foot pivots on the ball with the toes bent back 45-55°. [Neumann]
17. The knee is already bent 35-40° at toe-off and reaches its peak of about 60° at about 73%, when the swing foot passes the stance foot. [Perry], [Neumann]
18. The hip reaches about 10° of extension (thigh behind the body) just before 50%, and peak flexion (just over 30°) shortly **before** heel strike. [Neumann], [Perry]
19. The swing toe clears the ground by only 1.2-1.9 cm at mid-swing; the swing foot is slow at lift-off and landing and fastest in the middle. [Neumann], [ASK p.139]
20. Feet land 8-10 cm apart (heel centre to heel centre) and point 5-7° outward. [Neumann]

**Upper body (walk)**

21. Shoulders rotate 7-9° in total, against the pelvis, at normal speed. The phase difference is about 140-150°, not 180°. At slow speed (below about 0.8 m/s) the chest turns nearly with the pelvis (about 20°). [Neumann], [Pontzer], [TrunkReview]
22. The upper arm swings about 35° in total: about 25° behind vertical and about 10° in front. [Neumann]
23. The elbow is bent about 20° when the arm is back and about 45° when it is forward. [Neumann]
24. The right arm reaches its forward peak at or after left heel strike: 0% later by the lab source, about 12% later (3 frames of 24, on the down pose) by Williams. It is never ahead of the opposite leg. Forearm and hand peak later still (2 and 4 frames after the upper arm in one tutorial). [Neumann], [ASK p.107], [Rusty]
25. The head moves up and down with the body but with smoother motion (10-40% lower accelerations than the pelvis), turns about 5° left-right, and nods 1.5-8.5° opposite to its vertical motion. [Neumann], [Pontzer], [NASA]

**Run**

26. Each foot is on the ground for about 40-49% of the cycle in a slow jog, 31-40% in a faster run, about 22% in a sprint. There are two flight phases per cycle. [MDPI-run], [MannHagy], [JHK-sprint]
27. The body is lowest at mid-stance and highest in mid-flight: the reverse of the walk. Vertical travel is about 5-8 cm (range 3-8) and gets slightly smaller as speed rises. [LeeFarley] (S), [MDPI-run]
28. Cadence is 155-180 steps/min for recreational running at 7-13 km/h and rises only about 7% over that range; stride length rises about 70%. Elite sprint: about 274 steps/min. [MDPI-run], [JHK-sprint]
29. The knee is bent about 30° at landing, bends 15-20° more by mid-stance, and is still bent about 20° at toe-off. It never locks straight. [Hanley]
30. Peak knee bend in swing is about 120-125° in a distance run (heel comes up toward the buttock) and about 140° in a sprint, against 60° in a walk. [Hanley], [JHK-sprint]
31. Hip extension at toe-off is small (about 0-10° past neutral) in both jog and sprint. Stride length comes from flight, not from a big back-kick of the thigh. [Hanley], [JHK-sprint], [RunChapter] (S)
32. Elbows stay bent at about 90° or less; hands travel between hip and mid-chest and do not cross the midline; the upper arm reaches about 45° behind the body. [WikiRun]
33. Shoulders rotate about 24° at 3 m/s (three times the walking amount) and the head only about 6°. [Pontzer]

**Liveliness**

34. Consecutive steps are not identical: stride time varies by about 1-3%, stride length by about 2-4%, step width by about 4-5%; left-right asymmetry stays under 5%. [GaitVar] (S), [Pontzer], [Frontiers-asym]
35. Starting from standing: weight first shifts back and toward the stepping foot for a moment (so the body tips forward and toward the stance foot); the first step ends at about 90% of cruising speed; steady state by the third step (3-5). [GaitInit]
36. Turning: the head turns into the turn 0.2-0.6 s before the trunk. [Turn]

---

## What I could not verify

- **Novacheck 1998, "The biomechanics of running"**: the full text could not be opened (all copies blocked). The toe-off figures (39% running, 36% sprinting) are snippet level only. Joint-angle curves from that paper are not in this document; run joint numbers come from [Hanley], [JHK-sprint] and snippets.
- **Physiopedia gait and running pages**, **AngryAnimator walk tutorial**, **Animation Mentor walk tutorial**, **Larry's Toon Institute**, **PubMed Central full texts**: blocked or down. Not used, except where a search snippet is marked (S).
- **Perry "Gait Analysis" (book) and Whittle**: not available online. [Perry] here is Jacquelin Perry's own chapter in the Atlas of Limb Prosthetics, and [Neumann] is the walking chapter of Neumann's kinesiology textbook as hosted on clinicalgate.com (the fetch read about the first 70% of that page in detail).
- **Preston Blair**: only second-hand descriptions found; no numbers used.
- **The Animator's Survival Kit**: read from an OCR text of the book. Handwritten pages are badly recognised, so quotes were kept to lines that were clearly legible. Page numbers are the book's printed page numbers (PDF page minus 6).
- Not found at all: step length as a fraction of height or leg length; side bend of the spine in degrees; wrist/hand lag in lab data; pelvis rotation in running (degrees); trunk and head numbers for sprinting; vertical oscillation in sprinting; where the foot lands ahead of the centre of mass in a jog (cm); duration of the weight shift before the first step; braking posture when stopping; how a jog is started and stopped; step-turn vs spin-turn mechanics; hair and cloth lag in numbers.
- Disagreements left open: lateral centre-of-mass travel (4 vs 6 cm); frontal-plane pelvis numbers; exact timing of the low and high points (lab vs animation); arm peak timing (lab vs animation); jog stance share (31% to 49%); running trunk lean (2° to 18°, depends on definition); peak swing knee flexion in running (90° vs 120-125°); pelvis-shoulder phase in running (the extracted table repeated one value, so the running figure needs checking in the paper).
- Several variability and stopping figures are snippet level and I could not tie each to a single paper with certainty; they are marked (S).

---

## Sources

Gait analysis and biomechanics (opened and read):

- [Neumann] Neumann, "Kinesiology of Walking" (chapter of Kinesiology of the Musculoskeletal System): https://clinicalgate.com/kinesiology-of-walking/
- [Perry] Perry, "Normal Gait", Atlas of Limb Prosthetics ch. 13: https://www.oandplibrary.org/alp/chap13-01.asp
- [AAPMR] AAPM&R KnowledgeNow, "Biomechanics of Normal Gait": https://now.aapmr.org/biomechanics-normal-gait/
- [OUHSC-gait] Thompson, "Kinematic analyses of gait", Univ. of Oklahoma: https://ouhsc.edu/bserdac/dthompso/web/gait/knmatics/gait.htm
- [OUHSC-stride] Thompson, "Stride analysis" (Murray et al. data): https://ouhsc.edu/bserdac/dthompso/web/gait/KNMATICS/stride.htm
- [OUHSC-stance] Thompson, "Stance phase": https://ouhsc.edu/bserdac/dthompso/web/gait/knmatics/stance.htm
- [MSK] "Gait", Musculoskeletal Key: https://musculoskeletalkey.com/gait/
- [UBC] UBC KIN366 Concept Library, "Gait": https://wiki.ubc.ca/Course:KIN366/ConceptLibrary/Gait
- [WikiGait] Wikipedia, "Gait (human)": https://en.wikipedia.org/wiki/Gait_(human)
- [WikiLower] Wikipedia, "Lower-limb walking pattern": https://en.wikipedia.org/wiki/Lower-limb_walking_pattern
- [WikiArm] Wikipedia, "Arm swing in human locomotion": https://en.wikipedia.org/wiki/Arm_swing_in_human_locomotion
- [WikiPWS] Wikipedia, "Preferred walking speed": https://en.wikipedia.org/wiki/Preferred_walking_speed
- [WikiTrans] Wikipedia, "Transition from walking to running": https://en.wikipedia.org/wiki/Transition_from_walking_to_running
- [WikiRun] Wikipedia, "Running": https://en.wikipedia.org/wiki/Running
- [Pontzer] Pontzer et al. 2009, "Control and function of arm swing in human walking and running", J Exp Biol 212:523: https://journals.biologists.com/jeb/article/212/4/523/18953/Control-and-function-of-arm-swing-in-human-walking
- [TrunkReview] "Coordination of Axial Trunk Rotations During Gait in Low Back Pain: A Narrative Review", J Hum Kinet: https://jhk.termedia.pl/Coordination-of-Axial-Trunk-Rotations-During-Gait-in-Low-Back-Pain-A-Narrative-Review,158493,0,2.html
- [NASA] Peters, van Emmerik, Bloomberg, "Far and near visual acuity while walking..." (intro reviews head motion ranges): https://ntrs.nasa.gov/api/citations/20080026154/downloads/20080026154.pdf
- [Kuo] Kuo and Donelan 2010, "Dynamic Principles of Gait and Their Clinical Implications", Phys Ther: https://www.sfu.ca/locomotionlab/assets/physicaltherapyreview2010.pdf
- [GaitInit] Anand, Seipel, Rietdyk 2017, model of gait initiation (intro reviews experiments): https://purdue.edu/hhs/hk/Biomechanics-MotorBehavior/wp-content/uploads/2017/04/Anand-Seipel-Rietdyk-2017-Model-Gait-Initiation-Post-Print-version.pdf
- [Frontiers-asym] "Perception of gait asymmetry...", Front Psychol 2015: https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2015.00199/full
- [MannHagy] Mann and Hagy 1980, "Biomechanics of walking, running, and sprinting", Am J Sports Med (abstract): https://pubmed.ncbi.nlm.nih.gov/7416353/
- [Hanley] Hanley 2021, "The Biomechanics of Distance Running" (book chapter, accepted version): https://eprints.leedsbeckett.ac.uk/id/eprint/7491/6/TheBiomechanicsOfDistanceRunningAM-HANLEY.pdf
- [MDPI-run] "Establishment of Reference Values for Selected Spatiotemporal and Kinematic Running Parameters in Healthy Adult Recreational Runners...", J Funct Morphol Kinesiol: https://www.mdpi.com/2411-5142/11/3/350
- [JHK-sprint] "Kinematic Stride Characteristics of Maximal Sprint Running of Elite Sprinters", J Hum Kinet: https://jhk.termedia.pl/Kinematic-Stride-Characteristics-of-Maximal-Sprint-Running-of-Elite-Sprinters-Verification,158511,0,2.html
- [Front-sprint] Frontiers in Sports and Active Living 2025, sprint acceleration article: https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2025.1640223/full
- [Dorn] Dorn, Schache, Pandy 2012, "Muscular strategy shift in human running", J Exp Biol 215:1944: https://journals.biologists.com/jeb/article/215/11/1944/10883/Muscular-strategy-shift-in-human-running
- [JEB-gravity] "Reducing gravity takes the bounce out of running", J Exp Biol 2018: https://journals.biologists.com/jeb/article/221/3/jeb162024/20344/Reducing-gravity-takes-the-bounce-out-of-running
- [PLOS-lean] "The effect of forward postural lean on running economy, kinematics, and muscle activation", PLOS ONE: https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0302249

Animation (opened and read):

- [ASK] Richard Williams, The Animator's Survival Kit (OCR text; printed page numbers given): https://archive.org/details/taskav-01
- [Rusty] Rusty Animator, "How to make an animation walk cycle step by step": https://rustyanimator.com/animation-walk-cycle/
- [CAVE] CAVE Academy, "Animating a walk cycle": https://caveacademy.com/wiki/post-production-shots/animation/animation-training/introduction-to-animation-course/animating-a-walk-cycle/
- [AnimExplainers] "Walk Cycle & Walking Animation: 4 Poses, Frames": https://animationexplainers.com/walk-cycle-animation/
- [Monmouth] Monmouth University animation course, "Movement: Walk Cycle": https://animation.monmouth.edu/instruct/?p=351

Snippet level (S): seen only as search-result summaries, page not opened:

- [Novacheck] Novacheck 1998, "The biomechanics of running", Gait & Posture 7:77-95: https://www.sciencedirect.com/science/article/abs/pii/S0966636297000386
- [SixDet] Saunders/Inman six determinants, values and later criticism: https://pmc.ncbi.nlm.nih.gov/articles/PMC2816028 and https://www.doi.org/10.1016/j.jbiomech.2014.02.002
- [PMC-table] Double support 21.2-23.8% table: https://pmc.ncbi.nlm.nih.gov/articles/PMC8217618/table/T3
- [PMC3104090] Double support vs speed: https://pmc.ncbi.nlm.nih.gov/articles/PMC3104090
- [Rockers] Rocker timing: https://hersco.com/education-center/gait-cycle-1/ and https://wwrichard.net/category/biomechanics/segment-kinematics/
- [ToeClear] Winter toe clearance 1.29 cm: https://pmc.ncbi.nlm.nih.gov/articles/PMC7764443
- [ArmRU] Arm swing amplitude 24.6°: https://link.springer.com/article/10.1007/s11055-018-0647-8
- [ElbowKR] Elbow range in arm swing: https://koreascience.kr/article/JAKO202326857029300.pdf
- [Pozzo] Pozzo, Berthoz, Lefort 1990, head stabilisation: https://www.doi.org/10.1007/BF00230842
- [Hirasaki] Hirasaki et al. 1999, walking velocity and head movement: https://link.springer.com/doi/10.1007/s002210050781
- [NatureCOM] Vertical COM displacement rises with walking speed: https://www.nature.com/articles/s41598-017-17532-6
- [WalkRatio] Walk ratio: https://royalsocietypublishing.org/rsos/article/12/9/250740/235280/Effects-of-the-walk-ratio-on-the-effectiveness-of
- [GaitVar] Stride time and length variability: https://pmc.ncbi.nlm.nih.gov/articles/PMC5805232 and https://www.pubmed.gov/19713694/
- [Asym] "Assessing the asymmetry of free gait in healthy young subjects": https://www.researchgate.net/publication/321963919_Assessing_the_asymmetry_of_free_gait_in_healthy_young_subjects
- [GaitInit2] Lateral part of the weight shift at gait initiation: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5013047/
- [StopLimbs] "The interaction between leading and trailing limbs during stopping in humans": https://sciencedirect.com/science/article/abs/pii/S0304394001025253
- [StopMDPI] "Kinetic and Kinematic Analysis of Gait Termination: planned vs unplanned": https://doi.org/10.3390/app13127323
- [StopAge] Gait termination in young and older adults: https://www.researchgate.net/publication/8579430_Gait_termination_in_young_and_older_adults_Effects_of_stopping_stimulus_probability_and_stimulus_delay
- [StopCOP] Centre-of-pressure stages in gait termination: https://pmc.ncbi.nlm.nih.gov/articles/PMC5035220/figure/F1
- [Turn] "Walking along curved paths of different angles: the relationship between head and trunk turning" (this one's summary included the 0.2-0.6 s figure): https://cyberleninka.org/article/n/974665
- [Grasso] Grasso et al. 1996, "The predictive brain: anticipatory control of head direction": https://www.ovid.com/jnls/neuroreport/abstract/00001756-199604260-00015~the-predictive-brain-anticipatory-control-of-head-direction
- [TurnReview] Walking turn prediction review: https://www.researchgate.net/publication/330583588_Walking_Turn_Prediction_from_Upper_Body_Kinematics_A_Systematic_Review_with_Implications_for_Human-Robot_Interaction
- [HeadFollow] "Do walkers follow their heads?": https://pmc.ncbi.nlm.nih.gov/articles/PMC3592975/
- [LeeFarley] Lee and Farley 1998, "Determinants of the center of mass trajectory in human walking and running", J Exp Biol 201:2935: https://acnpsearch.tweb-dev.unibo.it/singlejournalindex/46584245
- [RunChapter] Running chapter with knee 40° mid-stance, 90° swing, hip 9°: https://www.taylorfrancis.com/books/e/9780203488300/chapters/10.4324/9780203488300-34
- [RunConsist] "Examination of running pattern consistency across speeds": https://www.researchgate.net/publication/362093938_Examination_of_running_pattern_consistency_across_speeds
- [Trial] Running retraining trial, vertical oscillation baseline: https://clinicaltrials.gov/study/NCT06988709
- [RunnersConnect] Vertical oscillation guide: https://runnersconnect.net/improve-your-vertical-oscillation-for-better-running-performance/
- [JEB-lean] "The influence of sagittal trunk lean on uneven running mechanics": https://journals.biologists.com/jeb/article/224/1/jeb228288/223358/The-influence-of-sagittal-trunk-lean-on-uneven
- [TrunkPitch] Trunk pitch oscillation in running: https://arxiv.org/pdf/1909.03687
- [Hasegawa] Hasegawa et al. 2007, foot strike patterns at 15 km of a half marathon: https://pubmed.ncbi.nlm.nih.gov/17685722/ ; recreational runners: https://pubmed.ncbi.nlm.nih.gov/22092253/
- [Schache] Lumbo-pelvic kinematics in running: https://www.researchgate.net/publication/11220206_Three-dimensional_angular_kinematics_of_the_lumbar_spine_and_pelvis_during_running
- [Salford] "The coordinated movement of the spine and pelvis during running": https://www.sciencedirect.com/science/article/abs/pii/S0167945715300646
- [Hinrichs] Hinrichs 1987, "Upper Extremity Function in Running II": https://www.researchgate.net/publication/285975069_Upper_Extremity_Function_in_Running_II_Angular_Momentum_Considerations
- [SprintCoach] Sprint acceleration coaching sources: https://elitesportsmag.com/training/sprint-mechanics-acceleration-technique-principles/ and https://research.poin-t-go.com/en/sports/general/track-sprint-mechanics-analysis
- [RunToSprint] Run-to-sprint transition and trunk lean: https://pubmed.ncbi.nlm.nih.gov/37481884/
- [AnimMistakes] General walk-cycle mistake lists: https://rebusfarm.net/blog/walking-animation-fundamentals-how-to-create-natural-character-movement and https://garagefarm.net/blog/walk-cycle-easy-steps-to-animate-walking-animation-for-beginners
