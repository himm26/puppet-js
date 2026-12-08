# Talking: mouth shapes, speech gestures, listener behaviour

Purpose: ground truth for adding "talking" to puppet-js (a voice clip drives mouth shapes; conversational gestures; listener behaviour). Constraints: deterministic per frame, offline, no ML, no Python, no GPU, no cloud.

How to read it:

- Every claim has an inline URL. **(S)** = secondary: I only saw it in a search-result summary or in a later paper that cites the original, and could not open the original. Treat as lower confidence.
- **(mine)** = something I ran or read in the local code during this research.
- **(design)** = my recommendation, not a sourced fact.
- "Not verified" means I looked and could not confirm it. Several important numbers (gesture lead in ms, listener blink rate, Williams/Blair's own text) fall in this bucket and are listed in section 7.

---

## 1. Mouth shapes (visemes)

### 1.1 Rhubarb's set: A-H plus X (9 shapes)

Source: [Rhubarb README](https://github.com/DanielSWolf/rhubarb-lip-sync). Six basic shapes (A-F), three optional extended ones (G, H, X). Default is to produce all nine; `--extendedShapes ""` gives only the six basic, and you can list just the extras you draw (e.g. `GX`).

| Shape | Mouth | Sounds |
|---|---|---|
| A | closed, slight lip pressure | P, B, M |
| B | slightly open, teeth together | most consonants (K, S, T) and EE as in "bee" |
| C | open | EH ("men"), AE ("bat"); some consonants by context |
| D | wide open | AA ("father") |
| E | slightly rounded | AO ("off"), ER ("bird") |
| F | puckered | UW ("you"), OW ("show"), W |
| G (extra) | upper teeth on lower lip | F, V |
| H (extra) | at least as open as C, not as wide as D; tongue up behind teeth | long L |
| X (extra) | rest; like A but relaxed | pauses |

Tweening notes from the same README: C is the in-between when going A or B to D; E is the in-between when going C or D to F. The README says to make sure A-C-D, B-C-D, C-E-F and D-E-F all look smooth. The first cue is always at 0.00 s, and the last line marks end of recording as closed.

Rhubarb's DAT export (for Moho/OpenToonz) can rename shapes to Preston Blair names with `--datUsePrestonBlair`; the README warns the mapping only happens at export ([README](https://github.com/DanielSWolf/rhubarb-lip-sync)). The Blair chart itself I could not verify from a first-party source (see section 7).

### 1.2 Preston Blair's set

Blair's phoneme series is about ten drawings. The only source I reached is a secondary blog summary ([impossiblekisses.blogspot.com](https://impossiblekisses.blogspot.com/2007/10/lip-synching-for-animation.html), S). It says the ten shapes cover almost any speech sound and that in-betweens between them work well. I could not fetch Blair's own book text, so I give no per-shape list from him. Rhubarb's 9 shapes are the working equivalent.

### 1.3 A second reference point: Meta's 15 visemes

[Meta's OVRLipSync viseme table](https://developers.meta.com/horizon/documentation/unity/audio-ovrlipsync-viseme-reference/) (3D, real-time): sil, PP (p b m), FF (f v), TH, DD (t d), kk (k g), CH (ch j sh), SS (s z), nn (n l), RR (r), aa, E, I, O, U. Useful as an upper bound: 15 is what a 3D rig wants; Rhubarb shows 6-9 is enough for a cartoon.

### 1.4 How many shapes do we really need?

- Rhubarb's own minimum is **6** (A-F), and its default is **9** ([README](https://github.com/DanielSWolf/rhubarb-lip-sync)).
- Phonemes that look the same on the lips collapse: p/b/m (closed), f/v (lip on teeth), rounded w/oo/o, and most consonants (k, s, t, n, d...) all read as a small open mouth with teeth. That is why B is a catch-all.
- (design) Draw **A, B, C, D, E, F, X first** (7). Add **G** (F/V) next because it is the most visible consonant shape; add **H** last (L is rarely noticed at cartoon scale). Each shape is a head-level `mouth` pose, not a whole new face, so the shape set is cheap to store.

### 1.5 Phoneme to shape map (ARPAbet, from Rhubarb's description plus Meta's table)

(design) Built by merging the two sources above; Rhubarb's own source code has the authoritative table and I did not read it.

| Shape | ARPAbet phonemes |
|---|---|
| A | P B M |
| B | K G T D S Z N TH DH CH JH SH ZH Y HH, IY, IH |
| C | EH AE AH EY AY (start) |
| D | AA AW |
| E | AO ER OY |
| F | UW OW UH W (and R as a lip-rounded consonant) |
| G | F V |
| H | L |
| X | silence |

Uncertain cells: IH (Meta: own viseme "I"; Rhubarb says only "EE" goes to B), R, diphthongs. Pick by looking at it, not by the table.

---

## 2. Driving mouth shapes from audio, offline

### 2.1 Loudness envelope: what works, what looks bad

Not a sourced section; no first-party paper compares envelope methods for cartoons. What I can support:

- Remotion's `visualizeAudio` is a frequency spectrum, not a loudness curve (see 2.3). For a mouth you want RMS per frame, which you can compute yourself from the `Float32Array` returned by `getAudioData`.
- Adobe's Character Animator docs describe its auto lip-sync as audio-to-viseme with a few shapes ([Adobe](https://www.adobe.com/learn/adobe-character-animator/web/lip-sync-mouth-shapes)); they do not describe an envelope-only mode, so I cannot cite one.
- (design) What I expect to work: RMS in a 20-40 ms window, normalised by the clip's 95th percentile, then quantised to 3-4 levels with hysteresis (rest / small / mid / wide). It has no idea what was said, so it can never close on M/B/P or purse on "oo". It looks like a flapping puppet (jaw only). It is a fallback, and it must be hysteretic: raw per-frame thresholds flicker.
- (design) Spectral hint for free: a high-frequency-to-low-frequency energy ratio can separate "ss/sh" (narrow, teeth) from vowels, and "low centroid + loud" from "oo/oh". Cheap, but unproven; test by eye.

### 2.2 Rhubarb: the real candidate

- **Licence: MIT.** The README says the generated lip-sync data belongs to you. Third-party deps are MIT/BSD/Boost/WTFPL; the CMU Sphinx US-English acoustic model is a BSD-2-clause variant. The only duty is to keep copyright notices if you ship the binary ([LICENSE.md](https://github.com/DanielSWolf/rhubarb-lip-sync/blob/master/LICENSE.md)).
- **Latest release v1.14.0, 2025-04-03**, assets Linux, macOS, Windows zips, macOS about 87 MB ([GitHub API](https://api.github.com/repos/DanielSWolf/rhubarb-lip-sync/releases)).
- **Local test (mine): the macOS binary is x86_64 only and segfaulted (exit 139) on this Apple-silicon Mac under Rosetta**, in default, `-r phonetic` and `-d dialog` modes, always at 0 % progress. `rhubarb --version` runs. `file` says "Mach-O 64-bit executable x86_64". So the shipped macOS build is not usable on this machine as is. Options: build from source for arm64 (not tried), or run it elsewhere (Linux/Windows/CI) and commit the output. I did not get a single successful run, so I cannot judge its quality on our clips.
- **Input:** WAV and Ogg Vorbis. **Recognisers:** `pocketSphinx` (default, English only) and `phonetic` (language-independent, "usually less precise"). The README recommends always passing a dialog text file with `-d`, even if inexact ([README](https://github.com/DanielSWolf/rhubarb-lip-sync)).
- **Output:** TSV (default), JSON, XML, DAT. JSON is `{ "metadata": {...}, "mouthCues": [ { "start", "end", "value" } ] }`; TSV lines are `seconds<TAB>shape` e.g. `0.05 D`, `0.27 C`, `0.31 B`, `0.43 X`. Each cue's end equals the next cue's start. DAT takes `--datFrameRate` (default 24).
- **Fit:** runs once, offline, at build time; the render only reads a JSON file, so it is perfectly deterministic. Treat it as an optional tool, never a runtime dependency.

### 2.3 Remotion `@remotion/media-utils` (installed: 4.0.290)

Read from the installed `dist/*.js` and `.d.ts` (mine), checked against docs.

| API | Takes | Returns | Notes |
|---|---|---|---|
| `getAudioData(src, {sampleRate?})` | URL | `{ channelWaveforms: Float32Array[], sampleRate, durationInSeconds, numberOfChannels, resultId, isRemote }` | `sampleRate` is the AudioContext rate, default 48000 (not the file's). Cached by src+sampleRate. Decoded in Chromium during render. Whole file lives in memory (100 s stereo = two 4.8 M-float arrays). Docs: [get-audio-data](https://www.remotion.dev/docs/get-audio-data). |
| `useWindowedAudioData({src, frame, fps, windowInSeconds})` | | `{ audioData \| null, dataOffsetInSeconds }` | Loads three windows around the frame via HTTP Range; for long audio. Hook exists from 4.0.240. Docs: [use-windowed-audio-data](https://www.remotion.dev/docs/use-windowed-audio-data). Docs say nothing about determinism. |
| `visualizeAudio({audioData, frame, fps, numberOfSamples, smoothing?, optimizeFor?, dataOffsetInSeconds?})` | | `number[]` length `numberOfSamples`, each 0-1, bass first | `numberOfSamples` must be a power of two. `smoothing` (default true) averages frames f-1, f, f+1. Docs: [visualize-audio](https://www.remotion.dev/docs/visualize-audio). |
| `getWaveformPortion({audioData, startTimeInSeconds, durationInSeconds, numberOfSamples, normalize?, outputRange?})` | | `{index, amplitude}[]` | Amplitude 0-1 by default; `normalize` defaults true, so the loudest sample in the *requested slice* becomes 1 (bad for a mouth: quiet frames inflate). Docs: [get-waveform-portion](https://www.remotion.dev/docs/get-waveform-portion). |

Findings from the source (mine):

- `visualizeAudio` takes `numberOfSamples * 2` raw samples starting `sampleSize/2` before the frame time, then FFTs them. At 48 kHz, `numberOfSamples = 64` is a window of **128 samples = 2.7 ms**; `1024` gives about 43 ms. So small values look at almost nothing; use 512-1024 if you want a spectrum per frame.
- It is a pure function of `(audioData, frame, fps, options)`: no randomness, no clock. The docs do not promise determinism; this is my reading of the code. It reads only the first channel.
- `smoothing` looks one frame *forward*; fine for offline render, and it means frame N's value depends on frame N+1's audio.
- Cheapest deterministic path (design): do the analysis in Node once, write a `mouth.json` cue list, and `import` it. No audio decoding at render time. That is also the only option that works with Rhubarb or any other offline tool.

### 2.4 macOS `say`: can it give phoneme timings?

Short answer: **no, not in anything I could run.**

- `man say` (mine, 2020-08-13 edition): audio out via `-o file` with `--file-format` (AIFF, caff, m4af, WAVE) and `--data-format` (e.g. `LEI16@22050`); `--progress` shows a meter; `-i/--interactive` prints the text highlighting words *as spoken, in the terminal*. No option writes timings. `say -o h.wav --data-format=LEI16@22050 "Hello world"` worked (0.94 s, mono 22.05 kHz).
- Apple documents embedded commands `[[inpt TEXT|PHON|TUNE]]`, `[[slnc ms]]`, `[[sync n]]`, `[[emph +/-]]`, `[[rate]]`, `[[pbas]]`, `[[pmod]]`, `[[rset]]`; and a `soPhonemeCallBack` / `NSSpeechSynthesizer willSpeakPhoneme:` callback ([Speech Synthesis Programming Guide: Fine Tuning](https://developer.apple.com/library/archive/documentation/UserExperience/Conceptual/SpeechSynthesisProgrammingGuide/FineTuning/FineTuning.html)). The guide recommends word and phoneme callbacks, not `sync`, for timing.
- Prosody marks in PHON mode: `1` primary stress, `2` secondary, `=` syllable break, `~` destressed, `_` normal, `+` emphatic (same page). `say -v Daniel -o p.aiff "[[inpt PHON]] h~EHl1Ow w~3rld"` produced a file without error (I did not listen to it; the phoneme symbol table is on a different Apple page I did not open).
- **Experiment A (mine), Swift `NSSpeechSynthesizer`, voice Daniel, `startSpeaking(to: file)`:** `willSpeakWord` fired for every word, but all within 0.356-0.361 s of start, because synthesis to a file runs far faster than real time. So the callback times are not usable as speech timings. `willSpeakPhoneme` fired **zero** times.
- **Experiment B (mine), same, speaking to the speaker at volume 0:** still **0 phoneme events** with both Daniel and Fred. `object(forProperty: .phonemeSymbols)` returned nil. The documented callback exists in the docs but does not fire with the voices installed here (macOS 26, Darwin 25.6).
- Not tried: `AVSpeechSynthesizer` (`willSpeakRangeOfSpeechString` is word-level by design, so I expect no gain), `[[sync]]` markers in real-time mode, JXA.
- (design) Practical text+timing route that needs no recogniser: render each word or phrase separately with `say`, measure each clip's duration, and lay out pauses yourself. Untested; prosody across word boundaries would differ from a one-shot render.
- (design) Better: use `say` only to *make test audio*, and get shapes from Rhubarb with `-d` (it forced-aligns known text, which is the case where it is strongest).

---

## 3. Conversational gestures timed to speech

Honest status: the qualitative rules are well supported; hard millisecond numbers are mostly behind paywalls I could not open.

### 3.1 Gesture structure and synchrony (qualitative)

- McNeill's **phonological synchrony rule**: "a gesture precedes or ends at, but does not follow, the phonological peak syllable of speech" (as quoted in [a 2024 corpus paper](https://frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2024.1345906/pdf), S; original is McNeill 1992, *Hand and Mind*, not read).
- Kendon (1980): the stroke is aligned with or precedes the speech element it relates to (same source, S).
- The same corpus paper reports representational gestures start *before* the word they depict, for both gesture onset and stroke onset (S). One cited figure: 72 % of strokes started before the lexical affiliate, on average **0.45 s** early (S, the original study was not identified). Another (Chinese multi-party) split: 60 % synchronous, 36 % before, 4 % after (S).
- Apex = peak or abrupt stop of the stroke ([Loehr 2007; Yasinnik 2004 via a later review](https://pubs.asha.org/doi/pdf/10.1044/2022_JSLHR-22-00451?download=true), S).

### 3.2 Beats and stressed syllables

- Leonard & Cummins (2011, motion capture): beat apex falls **within the stressed syllable**, aligned with the pitch peak (described in [Esteve-Gibert et al.](https://repositori.upf.edu/server/api/core/bitstreams/35c60503-71f3-45ff-acb1-115509e6309b/content), S; and [a 2026 handout](https://www.uni-trier.de/fileadmin/fb2/DGF/AGs/AG01/DGfS2026_AG1_01_Bosker.pdf), S). No ms offset found.
- Mandarin beats: apex was *least variable relative to the F0 peak* of the accented syllable ([Rohrer et al.](https://pure.mpg.de/pubman/item/item_3582991_2/component/file_3582992/Rohrer_etal_MultimodalMandarin_SP.pdf), S).
- Loehr: strokes align with pitch accents, and a gesture's scope usually ends at the end of an intonational phrase (S, via the same ASHA review).
- Rate: in one Frontiers study the mean interval between consecutive strokes was **870 ms** for beat-like sequences, 992 ms somewhat beat-like, 1119 ms not beat-like; 83.1 % of non-referential strokes overlapped a pitch-accented syllable ([Frontiers in Psychology 2018, 9:1514](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2018.01514/full)). That is about 1 beat per 0.9 s while *gesturing*, i.e. 65-70 per minute in busy runs; speakers do not gesture continuously.
- BEAT (Cassell, Vilhjalmsson, Bickmore, SIGGRAPH 2001, [paper](https://www.media.mit.edu/gnl/publications/siggraph2001.pdf)): text in, behaviours out, with prominent words as anchors for the gesture peak. A later survey notes BEAT generates beats only when no other gesture applies ([Brandhorst & Theune 2009](https://techfak.uni-bielefeld.de/ags/wbski/GW2009/page6/abstracts/Brandhorst+Theune.pdf), S). I did not read the paper's own rule set; I do not have its numbers.

### 3.3 Head nods and head motion with speech

- Hadar et al. (1983, 4 subjects): head movement amplitude correlates with peak loudness; the correlation is driven by fast, high-intensity movements ([CRIS record](https://cris.tau.ac.il/en/publications/kinematics-of-head-movements-accompanying-speech-during-conversat-2/); and via [PMC4166504](https://pmc.ncbi.nlm.nih.gov/articles/PMC4166504), S). Head moved "almost incessantly" during speaking turns (S).
- Munhall et al. (2004, Psych Science): head motion correlates strongly with F0 and amplitude in Japanese sentences and improves intelligibility ([PDF](https://www.queensu.ca/psychology/sites/psycwww/files/uploaded_files/Faculty/Kevin%20Munhall/Munhall_Psyc_Sci.pdf); I could not extract the text, only a search summary, S).
- Fast vs slow nods split at **1.5 Hz** (Goldsmiths preprint, [eprints-gro.gold.ac.uk](https://eprints-gro.gold.ac.uk/34329/1/head_nods_falk_preprint_2023.pdf), S; fetch failed).
- Not found: a primary source for nod amplitude in degrees or nod duration in ms. (design) see section 6.

### 3.4 Eyebrows

- Flecha-Garcia (2006, Edinburgh): brow raise **starts at, or just before, a pitch accent**; most pitch accents have no raise; more raises in instructions than in requests ([Edinburgh](https://era.ed.ac.uk/items/c1dfbb39-7eef-4b4d-aec0-8102dcc50453/full), S).
- Berger & Zellers 2022, monologues: **no** close temporal coordination of pitch and brow movement ([Frontiers](https://frontiersin.org/articles/10.3389/fcomm.2022.903015/full), S). So the link is a tendency, not a law.
- Durations: question-response raises had median **640 ms** (Nota et al. 2021, via a search summary, S). The greeting "eyebrow flash" is quoted as about 200 ms ([Wikipedia](https://en.wikipedia.org/wiki/Eyebrow_flash), secondary, no primary measurement found); onset about 100 ms (S, [PMC2238342](https://pmc.ncbi.nlm.nih.gov/articles/PMC2238342)).

---

## 4. Listener behaviour

- **Nod rate.** American dyads averaged **6.9 nods/min** (SD 2.17, range about 4.8-10.1 across people); Danish first meetings 10.3/min (one per 5.8 s); Japanese 10.4/min (one per 5.75 s); a separate figure of 2.7 head movements/min for Americans (Maynard) conflicts with 6.9, so the number depends heavily on definition. Listeners made 44 % of nods, speakers 56 %. All from one review of cross-cultural nodding found via [search](https://www.cambridge.org/core/journals/language-and-cognition/article/backchannel-behavior-is-idiosyncratic/F75D0AEEAF258399166A58E3DDCC7D7E) (S; I could not open the review itself). A more recent Cambridge paper in the same results is titled "Backchannel behavior is idiosyncratic" ([link](https://www.cambridge.org/core/journals/language-and-cognition/article/backchannel-behavior-is-idiosyncratic/F75D0AEEAF258399166A58E3DDCC7D7E)), which fits the wide spread: choose per character.
- **When backchannels happen.** Ward & Tsukahara: a region of **low pitch late in the speaker's utterance** cues listener feedback in both English and Japanese ([J. Pragmatics 2000 abstract](https://www.cs.utep.edu/nigel/abstracts/jprag00.html)). The 1999 follow-up uses a **110 ms** low-pitch region ([abstract](https://www.cs.utep.edu/nigel/abstracts/ipo99.html), S). Backchannels also tend to follow the end of an information unit or a disfluency (same). I could not get the response-delay numbers (often quoted around 0.5-1 s; not verified).
- **Gaze.** Listeners look at the speaker more than speakers look at the listener (Argyle & Cook 1976 as cited in several 2021-2025 papers, e.g. [Frontiers 2025](https://www.frontiersin.org/journals/communication/articles/10.3389/fcomm.2025.1524453/pdf), S). Kendon's pattern: listeners hold long gazes with brief glances away; speakers alternate with roughly equal durations (S). A review cites wide ranges: speakers look at the listener **20-65 %** of the time, listeners at the speaker **30-80 %** (S, the specific review was not identified). The "75 % / 40 %" figures I had in mind were **not verified**.
- **Blinks, baseline.** Bentivoglio et al. 1997 (150 volunteers): about **17/min at rest, 4-5/min reading, 26/min in free conversation**; conversation > rest > reading in 67 % of people ([abstract at PubMed 9399231](https://pubmed.ncbi.nlm.nih.gov/9399231/); numbers confirmed through secondary summaries, S, because PubMed would not load).
- **Blinks, speaking vs listening.** No clean per-minute numbers for a listener in the same conversation were found. What exists: speaking raises blink rate, driven by complex facial movement during speech rather than by thinking or hearing ([Brych et al. 2021, PLoS ONE](https://pmc.ncbi.nlm.nih.gov/articles/PMC8500445), S); blinking drops when listening to speech in noise (S). So (design) a listener should blink at about the resting rate, a speaker faster.
- **Blink duration.** Closing phase 50-130 ms (Stern 1984) or about 75-100 ms with the lid going down about twice as fast as it comes up (Evinger 1991), both as quoted in [a review](https://pmc.ncbi.nlm.nih.gov/articles/PMC4043155) (S). In conversation, "long" blinks are those above **410 ms** (longest quarter of a corpus); a 607 ms blink made speakers give shorter answers ([Hoemke, Holler, Levinson 2018](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6291193/), S). So ordinary blinks are under about 400 ms total.

---

## 5. Why 2D lip sync looks robotic or natural

Sourcing is thin: I did not reach Williams' *Animator's Survival Kit* or Blair's book. Everything in this section is tutorial-level (S) unless marked.

- **Lead the sound.** Start the mouth opening about **1-2 frames before** the sound ([Pluralsight](https://www.pluralsight.com/resources/blog/software-development/proven-tips-animating-believable-lip-sync), S). No authoritative textbook source found for the exact number. Perception data agrees on direction: people tolerate picture-leading-sound far better than the reverse. Dixon & Spitz 1980: asynchrony was undetected from about 75 ms audio-lead to 188 ms audio-lag for a hammer clip, and 131 ms lead to 258 ms lag for a narrator ([via PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3314884), S). So the mouth leading the audio by 1-2 frames (42-83 ms at 24 fps; 33-67 ms at 30) is inside the safe zone; the mouth *lagging* sound is the thing viewers notice first.
- **Close on B/M/P and hold.** Closed shapes should be held "a couple of frames", not blended through, or words read wrong (Pluralsight, S). Rhubarb's A is the closed shape for exactly these three ([README](https://github.com/DanielSWolf/rhubarb-lip-sync)).
- **Do not animate every frame / syllable.** Pluralsight (S): opening the jaw on every frame of audio feels slightly early and mechanical. A Dartmouth After Effects handout suggests about one key every **3 frames** ([PDF](https://film-media.dartmouth.edu/sites/department_film.prod/files/department_film/wysiwyg/lip_syncing_in_after_effects.pdf), S). Figma's guide: concentrate on stressed syllables and consonant hits, and hold key shapes a few frames longer than feels natural ([Figma](https://www.figma.com/resource-library/lip-sync-animation/), S).
- **Tweening.** Rhubarb's shape ordering (A/B to C to D; C/D to E to F) is the only first-party in-between guidance I have ([README](https://github.com/DanielSWolf/rhubarb-lip-sync)).
- **Jaw vs lips.** I found no source that quantifies this; (design) treat the jaw (open amount) and the lip shape (wide/round/closed) as two separate parameters in the puppet and drive jaw from loudness and lips from the shape.
- (design) Robotic signs to avoid: constant per-frame changes (no minimum hold), a full-open mouth on every vowel, no closure on bilabials, mouth not returning to rest in gaps, mouth lagging the audio, identical shape sequence for repeated words.

---

## 6. What this means for puppet-js

Recommended approach: **bake once, read per frame.** Mouth, nods, brows and blinks are all event lists (JSON) computed by a Node script before render. The render does only table look-ups by frame number, so it is deterministic regardless of the decoder.

### 6.1 Mouth

1. Shape set: **X, A, B, C, D, E, F** first, **G** and **H** optional (Rhubarb's A-H + X). Map phonemes per 1.5.
2. Cue source, in order of preference:
   - (a) Rhubarb JSON (`-d script.txt`, pocketSphinx), generated offline, committed as `*.mouth.json`. The macOS 1.14.0 binary segfaulted here (x86_64 only, exit 139), so build from source for arm64 or run it on Linux/CI.
   - (b) Hand-written cue list (start, shape) for short lines.
   - (c) Fallback: RMS-envelope-driven open/closed jaw only, 4 levels, with hysteresis. No phoneme shapes, no bilabial closure.
3. Cue-to-frame rules (design; starting values to tune by eye):
   - **Lead: 2 frames at 24-30 fps** (about 70 ms); try 1 if it looks early. Shift the whole track earlier rather than shifting the audio.
   - **Minimum hold: 2 frames** for any shape (3 for A, so bilabials register). Drop or merge a cue shorter than that into its neighbour.
   - Collapse repeated identical shapes; ignore a shape change that returns to the previous shape within 3 frames.
   - Do not open to D on every vowel: cap fast runs (cues under 80 ms) at C.
   - Between X and a word, insert nothing; between D and F go through E (Rhubarb's rule); A/B to D through C.
   - Rest (X) when a gap is over about 100 ms.
4. Two parameters: `jaw` (0-1 from the shape's openness, eased) and `lip shape`. Ease jaw over 1-2 frames; do not tween the lip shape across more than one frame.

### 6.2 Gestures

- **Beat frequency:** while speaking, one head or hand beat every **0.9-1.1 s** in an active phrase (870 ms mean stroke interval for beat-like runs, Frontiers 2018), then idle between phrases. Not every pitch accent gets one: pick about 1 in 2-3 stressed words (design; Flecha-Garcia found most accents have no brow raise).
- **Timing:** place the **apex on the stressed syllable** (loudness peak in the baked envelope), with the stroke starting before it and ending at it, never after (McNeill's rule). Stroke length (design): 150-250 ms, so with a 2-frame mouth lead the apex lands on the vowel onset. For iconic gestures the stroke may start up to ~0.45 s before the word (S).
- **Head nod on emphasis:** one down-up movement, **250-400 ms** total, 2-4 degrees of pitch, apex on the stressed syllable (design; no primary source found for degrees or ms; Hadar/Munhall only support "head moves with loudness and F0").
- **Brow raise on emphasis:** start at or just **before** the accented syllable (Flecha-Garcia), hold 200-300 ms, release over 100-200 ms (design, from the 200 ms flash and 640 ms question-raise figures). Use on about 1 in 4 accents. Raise longer (about 600 ms) on questions.
- Make everything seeded by the line id so two renders are identical.

### 6.3 Listener

- **Nods:** about **6-10 per minute** (American 6.9 +/- 2.2, Danish/Japanese about 10; make it a per-character setting, because behaviour is idiosyncratic). Place them at pauses and at the **end of the speaker's phrase** (low-pitch region of about 110 ms near the end, Ward & Tsukahara), not on a metronome. Use a smaller (1-2 degree), faster nod than the speaker's.
- **Gaze:** at the speaker most of the time; ranges in the literature are 30-80 % for listeners, so (design) default **about 70 %** with glances away of 0.5-1.5 s, and the speaker about 40 % toward the listener with roughly equal on/off. Glance away at the start of a thought.
- **Blinks:** listener about **17/min** (resting baseline, Bentivoglio); speaker about **26/min**. Per blink, close in about 2 frames and open in about 3 at 24 fps (about 200 ms total, inside the under-410 ms normal range; Hoemke). Add a blink at phrase boundaries (design). Space them with seeded jitter, never periodic.
- Reading-style fixation (4-5/min) is for a character reading something on screen, not for listening.

### 6.4 Pipeline

1. `say -v <voice> -o line.wav --data-format=LEI16@22050 "text"` (or any recorded clip) for audio.
2. Node script: (a) call Rhubarb if available; (b) read the WAV, compute RMS per 10 ms and its peaks (stress candidates); (c) write `line.talk.json` with mouth cues, nod/brow/beat times, listener blink/nod schedule.
3. Remotion render: `useCurrentFrame()` -> look up the active cue; no FFT, no `visualizeAudio`, no decoding needed for visuals.

---

## 7. Not verified / gaps

- Williams' *Animator's Survival Kit* and Blair's own phoneme chart: no first-party text reached. The "1-2 frames ahead" rule comes from tutorials only.
- Millisecond offset of gesture apex relative to stressed-syllable onset or F0 peak (Loehr 2012; Leonard & Cummins 2011): sources describe alignment but I saw no number. BEAT's own timing rules were not read.
- Primary nod duration and amplitude figures. My 250-400 ms and 2-4 degrees are design guesses.
- Listener-vs-speaker blink rates in the same conversation; the 75 %/40 % gaze figures; the backchannel response delay.
- Whether Rhubarb works on this machine: only the x86_64 binary exists and it crashed. Output quality on our voices is untested.
- Whether `NSSpeechSynthesizer` phoneme callbacks work on any voice: zero events on Daniel and Fred here; `AVSpeechSynthesizer` and `[[sync]]` untested.
- Remotion docs do not state determinism for `visualizeAudio`/`useWindowedAudioData`; my claim comes from reading the 4.0.290 source only.
