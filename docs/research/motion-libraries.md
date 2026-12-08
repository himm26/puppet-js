# Research: libraries for smoother character motion

Checked on 2 Dec 2026. Licence details come from one web search each, so treat them as leads to verify, not
confirmed terms.

## 1. Recorded human motion (motion capture data): the best fit

Our skeleton is solved in 3D, so recorded human movement can drive the joints directly. That gives natural weight
shift, arm swing and timing, which are the things that look robotic in our own movements.

| source | what it has | licence, as found |
|---|---|---|
| CMU Motion Capture Database | about 2,600 clips: walking, running, sitting, drinking and more | the most permissive; sources describe it as free for all uses including commercial, but one says research only, so check the official FAQ |
| Bandai Namco Research dataset | about 3,000 clips, including styled walks | non-commercial only, so not usable for a monetised channel |
| AMASS | a large research collection | non-commercial only |

Mixamo and the 100STYLE walk set did not come up in the search. From memory, Mixamo is free with an Adobe account
and allows commercial use; this is not verified.

What it costs us:
- **A converter.** We need a reader for the clip format (BVH) and a step that maps those joints onto ours. The
  three.js tools for this (`BVHLoader`, `SkeletonUtils.retargetClip`) are described by their own community as
  fragile, so a small converter of our own is safer.
- **Style.** Captured motion is realistic, not cartoony, and Kai has stylised proportions. Our foot planting would
  keep the feet from sliding.

## 2. Motion from your own video

Google's MediaPipe Pose reads a video and returns 3D joint positions in metres (origin at the hips), frame by
frame, with a visibility score per joint. You could film an action on a phone and have a character repeat it. The
data is noisy and needs smoothing, and turning joint positions into joint rotations is the hard part. A later
option for custom actions.

## 3. Full 2D animation systems (Spine, Rive, DragonBones)

These would replace puppet-js, not improve it. An animator still makes every movement by hand in their editor,
so they do not solve "looks robotic". Spine's runtime needs a paid editor licence; Rive's and DragonBones' runtimes
are reported as MIT. This is the route already decided against.

## Recommendation

Keep fixing our own movement rules (stiff standing, frozen holds, symmetric hands), since those need fixing either
way. Alongside, run a small test: load one CMU walk clip onto Kai and render it next to our own walk. If the
captured walk is clearly better, add recorded clips as a movement type and blend them with what we have.

Status: the test is proposed, not run. Waiting for the user's decision.

## Sources

- [CMU Motion Capture Database overview](https://www.roboticscenter.ai/datasets/cmu-mocap/)
- [CMU Motion Capture on Papers with Code](https://paperswithcode.com/dataset/cmu-motion-capture)
- [Free mocap moves from Bandai Namco](https://www.cgchannel.com/?p=136588)
- [AMASS licence](https://amass.is.tue.mpg.de/license.html)
- [three.js BVHLoader docs](https://threejs.org/docs/pages/BVHLoader.html)
- [Fixing SkeletonUtils retarget functions](https://discourse.threejs.org/t/fixing-skeletonutils-retarget-and-retargetclip-functions/65149)
- [MediaPipe Pose Landmarker guide](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker)
- [Rive vs Spine](https://rive.app/rive-vs-spine)
- [Spine Runtimes licence](https://raw.github.com/EsotericSoftware/spine-runtimes/master/LICENSE)
